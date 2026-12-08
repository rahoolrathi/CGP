export interface WaterEntry {
  id: string;
  ml: number;
  /** ISO time it was logged. */
  at: string;
}

export interface WaterDay {
  /** Qatar day, `yyyy-MM-dd`. */
  date: string;
  ml: number;
  goalMl: number;
}

/** One day's log, for browsing past days. */
export interface WaterDayDetail {
  date: string;
  ml: number;
  goalMl: number;
  entries: WaterEntry[];
}

export interface WaterSettings {
  goalMl: number;
  /** Reminders on or off. The phone schedules them at reminderTimes and skips the rest of a day once the goal is met. */
  reminders: boolean;
  /** "HH:mm" in Qatar time, sorted, at most 8. */
  reminderTimes: string[];
}

export interface WaterOverview {
  date: string;
  entries: WaterEntry[];
  /** Last 7 days, oldest first, today last. */
  week: WaterDay[];
  settings: WaterSettings;
  /** Days in a row the goal was reached, not counting today. */
  streak: number;
}

export const QUICK_AMOUNTS = [150, 250, 500] as const;
export const AMOUNT_RANGE = { min: 50, max: 1_500, step: 50 } as const;
export const GOAL_RANGE = { min: 1_000, max: 5_000, step: 100 } as const;

export type WaterErrorCode = 'network';

export class WaterError extends Error {
  constructor(readonly code: WaterErrorCode) {
    super(code);
    this.name = 'WaterError';
  }
}

export const totalMl = (entries: WaterEntry[]) => entries.reduce((sum, e) => sum + e.ml, 0);
