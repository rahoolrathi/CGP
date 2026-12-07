import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { syncActivity, type ActivityDay } from './activityApi';
import {
  askForPermission,
  getHealthStatus,
  openHealthConnectStore,
  readDays,
  type DayTotals,
  type HealthStatus,
} from './healthConnect';
import { lastQatarDays } from './qatarDay';
import { connectivity } from '../../shared/network/connectivity';
import { sessionActions } from '../auth/data/session';

const DAYS_TO_SYNC = 7;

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
 * Reads the last 7 days from Health Connect, shows them right away, then sends them
 * to the server. Runs each time the screen comes into focus or the app comes back.
 */
export function useActivity(employeeId: string) {
  const [health, setHealth] = useState<HealthStatus | 'checking'>('checking');
  const [days, setDays] = useState<DayTotals[]>([]);
  const [sync, setSync] = useState<SyncState>('idle');
  const [flagged, setFlagged] = useState<ActivityDay[]>([]);

  const refresh = useCallback(async () => {
    const found = await getHealthStatus().catch((): HealthStatus => 'unavailable');
    setHealth(found);
    const status = await setUpAfterSignIn(found).catch((): HealthStatus => found);
    if (status !== found) setHealth(status);
    if (status !== 'ready') return;

    const totals = await readDays(lastQatarDays(DAYS_TO_SYNC));
    setDays(totals);

    setSync('syncing');
    try {
      const saved = await syncActivity(employeeId, totals);
      setFlagged(saved.filter((day) => day.isFlagged));
      setSync('synced');
    } catch {
      // Only say "offline" when the phone really is; a server hiccup retries quietly on next focus.
      setSync(connectivity.isOnline() ? 'idle' : 'offline');
    }
  }, [employeeId]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      // Coming back from the Play Store or Health Connect settings.
      const sub = AppState.addEventListener('change', (next) => {
        if (next === 'active') void refresh();
      });
      return () => sub.remove();
    }, [refresh]),
  );

  const connect = useCallback(async () => {
    const status = await askForPermission();
    setHealth(status);
    if (status === 'ready') await refresh();
  }, [refresh]);

  const today = days.at(-1);

  return { health, days, today, sync, flagged, refresh, connect };
}
