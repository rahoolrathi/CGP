import {
  aggregateGroupByDuration,
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  RecordingMethod,
  requestPermission,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';
import { Linking } from 'react-native';
import type { QatarDay } from './qatarDay';

const recordTypes = ['Steps', 'Distance', 'ActiveCaloriesBurned', 'ExerciseSession'] as const;
const readPermissions = recordTypes.map((recordType) => ({
  accessType: 'read' as const,
  recordType,
}));
/** Lets the background job read steps while the app is closed (Android 14+, newer Health Connect). */
const backgroundPermission = {
  accessType: 'read' as const,
  recordType: 'BackgroundAccessPermission' as const,
};
const permissions = [...readPermissions, backgroundPermission];

export type HealthStatus = 'unavailable' | 'needsUpdate' | 'needsPermission' | 'ready';

export interface DayTotals {
  date: string;
  steps: number;
  distanceMeters: number;
  activeMinutes: number;
  caloriesKcal: number;
  source: string | null;
  /** Every app that contributed steps, so the server can check them against its allow-list. */
  sources: string[];
  /** Steps typed in by hand in some app; left out of `steps` and reported for review. */
  manualSteps: number;
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const sdk = await getSdkStatus();
  if (sdk === SdkAvailabilityStatus.SDK_UNAVAILABLE) return 'unavailable';
  if (sdk === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needsUpdate';

  await initialize();
  const granted = await getGrantedPermissions();
  const hasSteps = granted.some((p) => p.recordType === 'Steps' && p.accessType === 'read');
  return hasSteps ? 'ready' : 'needsPermission';
}

/** Whether Health Connect lets this app read while it is in the background. */
export async function hasBackgroundAccess(): Promise<boolean> {
  await initialize();
  const granted = await getGrantedPermissions();
  return granted.some((p) => p.recordType === 'BackgroundAccessPermission');
}

export async function askForPermission(): Promise<HealthStatus> {
  await initialize();
  await requestPermission(permissions);
  return getHealthStatus();
}

const HEALTH_CONNECT_PACKAGE = 'com.google.android.apps.healthdata';

/**
 * Before Android 14, Health Connect is a separate Play Store app. When it is missing or outdated
 * its settings screen does not exist, so send the user to its Play Store page instead.
 */
export async function openHealthConnectStore(): Promise<void> {
  const onboarding = encodeURIComponent('healthconnect://onboarding');
  try {
    await Linking.openURL(`market://details?id=${HEALTH_CONNECT_PACKAGE}&url=${onboarding}`);
  } catch {
    await Linking.openURL(
      `https://play.google.com/store/apps/details?id=${HEALTH_CONNECT_PACKAGE}`,
    );
  }
}

/** Opens Health Connect's own settings, falling back to the Play Store if it cannot be opened. */
export function openHealthConnect(status: HealthStatus): void {
  if (status === 'ready' || status === 'needsPermission') {
    try {
      openHealthConnectSettings();
      return;
    } catch {
      // Fall through to the store.
    }
  }
  void openHealthConnectStore().catch(() => undefined);
}

/** Reads the daily totals for each day from Health Connect. */
export async function readDays(days: QatarDay[]): Promise<DayTotals[]> {
  return Promise.all(days.map(readDay));
}

async function readDay(day: QatarDay): Promise<DayTotals> {
  const timeRangeFilter = {
    operator: 'between' as const,
    startTime: day.start.toISOString(),
    endTime: day.end.toISOString(),
  };

  const [steps, distance, calories, exercise] = await Promise.all([
    aggregateRecord({ recordType: 'Steps', timeRangeFilter }),
    aggregateRecord({ recordType: 'Distance', timeRangeFilter }).catch(() => null),
    aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter }).catch(() => null),
    aggregateRecord({ recordType: 'ExerciseSession', timeRangeFilter }).catch(() => null),
  ]);

  // If the raw records can't be read, manual entries can't be taken off: the day is sent as
  // unverified so the server flags it for review instead of trusting the total.
  const manualOrNull = await manualStepsIn(timeRangeFilter).catch(() => null);
  const manual = manualOrNull ?? 0;

  return {
    date: day.date,
    steps: Math.max(0, steps.COUNT_TOTAL - manual),
    distanceMeters: Math.round(distance?.DISTANCE.inMeters ?? 0),
    activeMinutes: Math.round((exercise?.EXERCISE_DURATION_TOTAL.inSeconds ?? 0) / 60),
    caloriesKcal: Math.round(calories?.ACTIVE_CALORIES_TOTAL.inKilocalories ?? 0),
    source: steps.dataOrigins[0] ?? null,
    sources: [...steps.dataOrigins.slice(0, 9), ...(manualOrNull === null ? ['unverified'] : [])],
    manualSteps: manual,
  };
}

/**
 * Health Connect's daily total includes steps a person typed in by hand. Only sensor-recorded
 * steps count, so manual entries are summed here and taken off the total.
 */
async function manualStepsIn(timeRangeFilter: {
  operator: 'between';
  startTime: string;
  endTime: string;
}): Promise<number> {
  let total = 0;
  let pageToken: string | undefined;
  do {
    const page = await readRecords('Steps', { timeRangeFilter, pageSize: 1000, pageToken });
    for (const record of page.records) {
      if (record.metadata?.recordingMethod === RecordingMethod.RECORDING_METHOD_MANUAL_ENTRY) {
        total += record.count;
      }
    }
    pageToken = page.pageToken || undefined;
  } while (pageToken);
  return total;
}

/**
 * Today's steps per hour, index 0 = midnight Qatar time, up to the current hour. Hourly totals
 * are for the chart only (the daily total, with manual entries taken off, is what counts).
 */
export async function readHourlySteps(day: QatarDay): Promise<number[]> {
  const hours = Array.from({ length: 24 }, () => 0);
  const groups = await aggregateGroupByDuration({
    recordType: 'Steps',
    timeRangeFilter: {
      operator: 'between',
      startTime: day.start.toISOString(),
      endTime: day.end.toISOString(),
    },
    timeRangeSlicer: { duration: 'HOURS', length: 1 },
  });
  for (const group of groups) {
    const index = Math.floor((Date.parse(group.startTime) - day.start.getTime()) / 3_600_000);
    if (index >= 0 && index < 24) hours[index] = group.result.COUNT_TOTAL;
  }
  return hours;
}
