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

export const badgeIcons = ['footprints', 'star', 'flame', 'route', 'trophy'] as const;
export type BadgeIcon = (typeof badgeIcons)[number];

export const badgeTiers = ['bronze', 'gold', 'maroon'] as const;
export type BadgeTier = (typeof badgeTiers)[number];

export interface Badge {
  /** Stable key; the name and description come from i18n `history.badges.items.<id>`. */
  id: string;
  icon: BadgeIcon;
  tier: BadgeTier;
  /** Set once unlocked (Qatar date). */
  earnedOn: string | null;
  progress: number;
  target: number;
  /** i18n key under `history.units` for the progress numbers. */
  unit: 'days' | 'steps' | 'km';
}

export interface HistorySummary {
  /** Today in Qatar, `yyyy-MM-dd`. */
  today: string;
  /** First day with data; the calendar cannot go back before its month. */
  firstDay: string;
  goals: MetricGoals;
  coinBalance: number;
  streak: StreakSummary;
  badges: Badge[];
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
