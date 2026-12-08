import type {
  CalorieDay,
  CalorieDayDetail,
  CalorieEntry,
  CalorieKind,
  CalorieOverview,
  CalorieSettings,
} from './model';

export interface CaloriesRepository {
  overview(): Promise<CalorieOverview>;
  /** The key stops a retried request logging the same food twice. */
  add(
    kcal: number,
    kind: CalorieKind,
    name: string | null,
    idempotencyKey: string,
  ): Promise<CalorieEntry>;
  edit(
    entryId: string,
    kcal: number,
    kind: CalorieKind,
    name: string | null,
  ): Promise<CalorieEntry>;
  remove(entryId: string): Promise<void>;
  /** A past day's log (Qatar day, yyyy-MM-dd). */
  day(date: string): Promise<CalorieDayDetail>;
  /** Daily totals from..to inclusive, at most 42 days. */
  history(from: string, to: string): Promise<CalorieDay[]>;
  saveSettings(patch: Partial<CalorieSettings>): Promise<CalorieSettings>;
}
