import type { CalorieEntry, CalorieKind, CalorieOverview, CalorieSettings } from './model';

export interface CaloriesRepository {
  overview(): Promise<CalorieOverview>;
  /** The key stops a retried request logging the same food twice. */
  add(kcal: number, kind: CalorieKind, idempotencyKey: string): Promise<CalorieEntry>;
  remove(entryId: string): Promise<void>;
  saveSettings(patch: Partial<CalorieSettings>): Promise<CalorieSettings>;
}
