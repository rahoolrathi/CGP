import { useFocusEffect } from 'expo-router';
import { offlineCache } from '../../shared/offlineCache';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { getActivity, syncActivity, type ActivityDay } from './activityApi';
import { DAYS_TO_SYNC, startBackgroundSync, syncStepsQuietly } from './backgroundSync';
import {
  askForPermission,
  getHealthStatus,
  hasBackgroundAccess,
  openHealthConnectStore,
  readDays,
  type DayTotals,
  type HealthStatus,
} from './healthConnect';
import { lastQatarDays } from './qatarDay';
import { connectivity } from '../../shared/network/connectivity';
import { preferences } from '../../shared/storage';
import { sessionActions } from '../auth/data/session';
import { onUserChange } from '../../shared/userScope';

type SyncState = 'idle' | 'syncing' | 'synced' | 'offline';

/**
 * Right after sign-in, takes the person straight into Health Connect setup: the permission
 * dialog when it is installed, or its Play Store page when it is not (then the dialog once
 * they come back). Asks once per sign-in; after that the Home card offers it.
 */
async function setUpAfterSignIn(status: HealthStatus): Promise<HealthStatus> {
  const setup = sessionActions.healthSetup();
  if (setup === 'none' || setup === 'asking') return status;
  if (status === 'needsPermission') {
    // The same dialog asks for background access, so the one-time ask below is not needed.
    preferences.set('healthBackgroundAsked', '1');
    sessionActions.setHealthSetup('asking');
    try {
      return await askForPermission();
    } finally {
      sessionActions.setHealthSetup('none');
    }
  }
  if (status === 'needsUpdate' && setup === 'fresh') {
    sessionActions.setHealthSetup('store');
    await openHealthConnectStore().catch(() => undefined);
    return status;
  }
  if (status !== 'needsUpdate') sessionActions.setHealthSetup('none');
  return status;
}

/**
 * People who connected before background sync existed were never asked for background
 * access. Ask them once, then leave it to Health Connect's own settings.
 */
async function askForBackgroundOnce(): Promise<void> {
  if (preferences.get('healthBackgroundAsked') === '1') return;
  if (sessionActions.healthSetup() !== 'none') return;
  if (await hasBackgroundAccess()) {
    preferences.set('healthBackgroundAsked', '1');
    return;
  }
  preferences.set('healthBackgroundAsked', '1');
  sessionActions.setHealthSetup('asking');
  try {
    await askForPermission();
  } finally {
    sessionActions.setHealthSetup('none');
  }
}

/**
 * Home, Profile and Help can all ask to sync as the app opens (focus plus "app became
 * active"). Identical days sent within a few seconds share one request.
 */
let lastSync: { key: string; at: number; result: ReturnType<typeof syncActivity> } | null = null;
onUserChange(() => {
  lastSync = null;
});
const SYNC_REUSE_MS = 5000;

function syncOnce(employeeId: string, totals: DayTotals[]) {
  const key = `${employeeId}:${JSON.stringify(totals)}`;
  if (lastSync && lastSync.key === key && Date.now() - lastSync.at < SYNC_REUSE_MS) {
    return lastSync.result;
  }
  const result = syncActivity(employeeId, totals);
  lastSync = { key, at: Date.now(), result };
  // A failed send must not be reused.
  result.catch(() => {
    if (lastSync?.result === result) lastSync = null;
  });
  return result;
}

/**
 * The server keeps the higher count per day, so a day it has more steps for (another phone,
 * before a reinstall) shows the server's totals instead of this phone's.
 */
function withServerDays(phone: DayTotals[], server: ActivityDay[]): DayTotals[] {
  const byDate = new Map(server.map((day) => [day.date, day]));
  return phone.map((day) => {
    const saved = byDate.get(day.date);
    if (!saved || saved.steps <= day.steps) return day;
    return {
      ...day,
      steps: saved.steps,
      distanceMeters: saved.distanceMeters,
      activeMinutes: saved.activeMinutes,
      caloriesKcal: saved.caloriesKcal,
    };
  });
}

/**
 * Reads the last 7 days from Health Connect, shows them right away, then sends them
 * to the server. Runs each time the screen comes into focus, the app comes back or goes to the
 * background; while the app is closed, the background job keeps syncing.
 */
export function useActivity(employeeId: string) {
  const [health, setHealth] = useState<HealthStatus | 'checking'>('checking');
  const [days, setDays] = useState<DayTotals[]>([]);
  const [sync, setSync] = useState<SyncState>('idle');
  const [flagged, setFlagged] = useState<ActivityDay[]>([]);
  // When the server last had this phone's steps, for the offline chip.
  const [lastSync, setLastSync] = useState<string | null>(() =>
    offlineCache.read<string>('lastSync'),
  );

  const refresh = useCallback(async () => {
    const found = await getHealthStatus().catch((): HealthStatus => 'unavailable');
    // Right after sign-in the permission dialog opens by itself, so the "Connect your steps"
    // card must not flash behind it: stay on the skeleton until the person has answered.
    const setup = sessionActions.healthSetup();
    const dialogComing = found === 'needsPermission' && setup !== 'none';
    if (!dialogComing) setHealth(found);
    const status = await setUpAfterSignIn(found).catch((): HealthStatus => found);
    // The dialog is open from another refresh (the app blurred while it showed); that one updates.
    if (setup === 'asking' && status === 'needsPermission') return;
    setHealth(status);
    if (status !== 'ready') return;
    await askForBackgroundOnce().catch(() => undefined);
    void startBackgroundSync();

    const totals = await readDays(lastQatarDays(DAYS_TO_SYNC));
    setDays(totals);

    setSync('syncing');
    try {
      const saved = await syncOnce(employeeId, totals);
      setFlagged(saved.filter((day) => day.isFlagged));
      const at = new Date().toISOString();
      offlineCache.write('lastSync', at);
      setLastSync(at);
      setSync('synced');
    } catch {
      // Only say "offline" when the phone really is; a server hiccup retries quietly on next focus.
      setSync(connectivity.isOnline() ? 'idle' : 'offline');
    }

    try {
      setDays(withServerDays(totals, await getActivity(employeeId)));
    } catch {
      // Offline or a server hiccup: the phone's own counts stay on screen.
    }
  }, [employeeId]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      // Coming back from the Play Store or Health Connect settings, and one last send
      // on the way out so the server has the latest count before the background job runs.
      const sub = AppState.addEventListener('change', (next) => {
        if (next === 'active') void refresh();
        else if (next === 'background') void syncStepsQuietly(employeeId).catch(() => undefined);
      });
      return () => sub.remove();
    }, [refresh, employeeId]),
  );

  const connect = useCallback(async () => {
    preferences.set('healthBackgroundAsked', '1');
    const status = await askForPermission();
    setHealth(status);
    if (status === 'ready') await refresh();
  }, [refresh]);

  const today = days.at(-1);

  return { health, days, today, sync, lastSync, flagged, refresh, connect };
}
