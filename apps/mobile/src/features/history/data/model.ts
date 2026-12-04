/**
 * History domain types shared by the screen and every data source (fake today, HTTP later).
 * They mirror the planned `/api/v1/me/history` contract, so swapping the source needs no UI change.
 * Dates are Qatar calendar days as `yyyy-MM-dd`; the server decides which day a step belongs to.
 */

/** Totals for one Qatar day. */
export interface HistoryDay {
  date: string;
  steps: number;
  distanceMeters: number;
  activeMinutes: number;
  caloriesKcal: number;
  /** Held for admin review (manual entry or an implausible value). */
  isFlagged: boolean;
}

export const metrics = ['steps', 'distance', 'active', 'calories'] as const;
export type Metric = (typeof metrics)[number];

/** Daily targets per metric. Steps is the user's goal; the rest are guides for the chart. */
export type MetricGoals = Record<Metric, number>;

export type MilestoneStatus = 'collected' | 'ready' | 'locked';

/** Coins unlocked for keeping a streak going. Recognition only: coins have no cash value. */
export interface StreakMilestone {
  days: number;
  reward: number;
  status: MilestoneStatus;
}

export interface StreakSummary {
  current: number;
  best: number;
  /** The last 7 days, oldest first: whether the goal was reached that day. */
  lastSevenDays: { date: string; reached: boolean }[];
  milestones: StreakMilestone[];
}

export interface HistorySummary {
  /** Today in Qatar, `yyyy-MM-dd`. */
  today: string;
  /** First day with data; the calendar cannot go back before its month. */
  firstDay: string;
  goals: MetricGoals;
  coinBalance: number;
  streak: StreakSummary;
}

export interface CollectResult {
  coinBalance: number;
  streak: StreakSummary;
}

export const historyErrorCodes = ['notReady', 'alreadyCollected', 'network', 'unknown'] as const;
export type HistoryErrorCode = (typeof historyErrorCodes)[number];

export class HistoryError extends Error {
  constructor(readonly code: HistoryErrorCode) {
    super(code);
    this.name = 'HistoryError';
  }
}
