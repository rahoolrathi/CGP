import { addDays } from '../../../shared/dates';
import type { HistoryDay, Metric, MetricGoals, StreakMilestone } from './model';

/** Streak milestones and the coins each one unlocks. The server owns the real values. */
export const streakRewards: readonly { days: number; reward: number }[] = [
  { days: 7, reward: 20 },
  { days: 15, reward: 50 },
  { days: 30, reward: 100 },
];

/** The value of one metric on a day, in display units (steps, km, min, kcal). */
export function metricValue(day: HistoryDay | undefined, metric: Metric): number {
  if (!day) return 0;
  switch (metric) {
    case 'steps':
      return day.steps;
    case 'distance':
      return day.distanceMeters / 1000;
    case 'active':
      return day.activeMinutes;
    case 'calories':
      return day.caloriesKcal;
  }
}

export function reachedGoal(day: HistoryDay | undefined, goals: MetricGoals): boolean {
  return !!day && !day.isFlagged && day.steps >= goals.steps;
}

/** Share of the step goal, 0..1. */
export function goalShare(day: HistoryDay | undefined, goals: MetricGoals): number {
  if (!day || goals.steps <= 0) return 0;
  return Math.min(day.steps / goals.steps, 1);
}

/**
 * Days in a row that reached the goal, ending today. If today's goal is not reached yet,
 * the streak still counts up to yesterday, so it does not "break" in the morning.
 */
export function currentStreak(
  byDate: ReadonlyMap<string, HistoryDay>,
  today: string,
  goals: MetricGoals,
) {
  let day = reachedGoal(byDate.get(today), goals) ? today : addDays(today, -1);
  let count = 0;
  while (reachedGoal(byDate.get(day), goals)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

export function bestStreak(days: readonly HistoryDay[], goals: MetricGoals): number {
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    const continues = previous !== null && addDays(previous, 1) === day.date;
    run = reachedGoal(day, goals) ? (continues ? run + 1 : 1) : 0;
    best = Math.max(best, run);
    previous = day.date;
  }
  return best;
}

export function milestoneStatuses(
  streak: number,
  collected: ReadonlySet<number>,
): StreakMilestone[] {
  return streakRewards.map(({ days, reward }) => ({
    days,
    reward,
    status: collected.has(days) ? 'collected' : streak >= days ? 'ready' : 'locked',
  }));
}

/** Formats a metric for display: whole numbers, except distance with one decimal. */
export function formatMetric(value: number, metric: Metric, language: string): string {
  return value.toLocaleString(language, {
    maximumFractionDigits: metric === 'distance' ? 1 : 0,
    minimumFractionDigits: metric === 'distance' && value > 0 ? 1 : 0,
  });
}
