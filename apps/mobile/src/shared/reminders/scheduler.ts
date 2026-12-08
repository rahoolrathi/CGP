import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { addDays } from '../dates';

export type ReminderKind = 'water' | 'calories';

/** How many days ahead to schedule. Opening the app (or logging) plans again. */
const DAYS_AHEAD = 7;
const CHANNEL = 'reminders';
/** Qatar has no daylight saving, so a fixed offset is exact. */
const QATAR_OFFSET = '+03:00';

export interface ReminderPlan {
  enabled: boolean;
  times: readonly string[];
  /** Qatar date of today, from the server. */
  today: string;
  /** Skip what is left of today, e.g. the water goal is already met. */
  skipToday: boolean;
  title: string;
  body: string;
  channelName: string;
}

// One plan at a time per kind, so a quick toggle can't leave stale reminders behind.
const queues: Record<ReminderKind, Promise<void>> = {
  water: Promise.resolve(),
  calories: Promise.resolve(),
};

function idPrefix(kind: ReminderKind) {
  return `reminder-${kind}-`;
}

async function cancelKind(kind: ReminderKind) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(idPrefix(kind)))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

async function schedule(kind: ReminderKind, plan: ReminderPlan) {
  await cancelKind(kind);
  if (!plan.enabled || plan.times.length === 0) return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: plan.channelName,
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#8A1538',
    });
  }
  const soon = Date.now() + 30_000;
  const jobs: Promise<string>[] = [];
  for (let offset = 0; offset < DAYS_AHEAD; offset++) {
    if (offset === 0 && plan.skipToday) continue;
    const day = addDays(plan.today, offset);
    for (const time of plan.times) {
      const at = new Date(`${day}T${time}:00${QATAR_OFFSET}`);
      if (Number.isNaN(at.getTime()) || at.getTime() < soon) continue;
      jobs.push(
        Notifications.scheduleNotificationAsync({
          identifier: `${idPrefix(kind)}${day}-${time}`,
          content: {
            title: plan.title,
            body: plan.body,
            data: { type: kind === 'water' ? 'waterReminder' : 'calorieReminder' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: at,
            channelId: CHANNEL,
          },
        }),
      );
    }
  }
  await Promise.all(jobs);
}

/** Replaces this kind's scheduled reminders with the plan. Never throws. */
export function planReminders(kind: ReminderKind, plan: ReminderPlan): Promise<void> {
  queues[kind] = queues[kind].then(() => schedule(kind, plan)).catch(() => undefined);
  return queues[kind];
}

/** On sign-out: no reminders for someone who is no longer here. */
export function cancelAllReminders(): Promise<void> {
  const run = async () => {
    await cancelKind('water');
    await cancelKind('calories');
  };
  return run().catch(() => undefined);
}

/** Asks for notification permission from a tap (turning reminders on, adding a time). */
export async function ensureReminderPermission(): Promise<'granted' | 'blocked'> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'blocked';
    return (await Notifications.requestPermissionsAsync()).granted ? 'granted' : 'blocked';
  } catch {
    return 'blocked';
  }
}
