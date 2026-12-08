export type CalorieKind = 'drink' | 'snack' | 'meal' | 'other';

export interface CalorieEntry {
  id: string;
  kcal: number;
  kind: CalorieKind;
  /** What it was, e.g. "Chicken machboos"; null for quick adds. */
  name: string | null;
  /** ISO time it was logged. */
  at: string;
  /** Set on entries added on this phone, so the row keeps its key when the server id arrives. */
  localKey?: string;
}

export interface CalorieDay {
  /** Qatar day, `yyyy-MM-dd`. */
  date: string;
  kcal: number;
  goalKcal: number;
}

/** One day's log, for browsing past days. */
export interface CalorieDayDetail {
  date: string;
  kcal: number;
  goalKcal: number;
  entries: CalorieEntry[];
}

export interface CalorieSettings {
  goalKcal: number;
  /** Meal reminders on or off; the phone schedules them at reminderTimes. */
  reminders: boolean;
  /** "HH:mm" in Qatar time, sorted, at most 8. */
  reminderTimes: string[];
}

export interface CalorieOverview {
  date: string;
  entries: CalorieEntry[];
  /** Last 7 days, oldest first, today last. */
  week: CalorieDay[];
  settings: CalorieSettings;
  /** Days in a row with something logged, not counting today. */
  streak: number;
}

export const QUICK_ADDS: readonly { kcal: number; kind: CalorieKind }[] = [
  { kcal: 120, kind: 'drink' },
  { kcal: 250, kind: 'snack' },
  { kcal: 500, kind: 'meal' },
];
/** Longest meal name the server accepts. */
export const NAME_MAX = 60;
export const KINDS: readonly CalorieKind[] = ['meal', 'snack', 'drink', 'other'];

export const QUICK_CHIPS = [100, 250, 400, 600] as const;
export const AMOUNT_RANGE = { min: 50, max: 3_000, step: 50 } as const;
export const GOAL_RANGE = { min: 1_200, max: 5_000, step: 50 } as const;
export const DEFAULT_GOAL_KCAL = 2_200;

export class CaloriesError extends Error {
  constructor(readonly code: 'network') {
    super(code);
    this.name = 'CaloriesError';
  }
}

export const totalKcal = (entries: CalorieEntry[]) => entries.reduce((sum, e) => sum + e.kcal, 0);
