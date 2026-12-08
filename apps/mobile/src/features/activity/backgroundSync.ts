import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { getSession } from '../auth/data/session';
import { syncActivity } from './activityApi';
import { getHealthStatus, readDays } from './healthConnect';
import { lastQatarDays } from './qatarDay';

/**
 * Keeps steps flowing to the server while the app is closed. Android's WorkManager runs this
 * about every 15 minutes (it may stretch the gap in battery saver or Doze). The server replaces
 * days it already has, so overlapping with a foreground sync is harmless.
 */
const TASK = 'cgb.stepSync';
export const DAYS_TO_SYNC = 7;
const MINUTES = 15;

/** Reads the last week and sends it, with no prompts or UI. Throws when it could not. */
export async function syncStepsQuietly(employeeId: string): Promise<void> {
  if ((await getHealthStatus()) !== 'ready') return;
  await syncActivity(employeeId, await readDays(lastQatarDays(DAYS_TO_SYNC)));
}

// Defined at load (index.js imports this first) so a headless start can find the task.
TaskManager.defineTask(TASK, async () => {
  const employee = getSession().employee;
  if (!employee) {
    // Signed out since the job was scheduled: stop waking the phone.
    await BackgroundTask.unregisterTaskAsync(TASK).catch(() => undefined);
    return BackgroundTask.BackgroundTaskResult.Success;
  }
  try {
    await syncStepsQuietly(employee.id);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    // No background read access, offline, or the server is down: try again next run.
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Schedules the background sync once Health Connect is connected. Safe to call repeatedly. */
export async function startBackgroundSync(): Promise<void> {
  try {
    if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available)
      return;
    if (await TaskManager.isTaskRegisteredAsync(TASK)) return;
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: MINUTES });
  } catch {
    // A build without the native module: foreground sync still works.
  }
}
