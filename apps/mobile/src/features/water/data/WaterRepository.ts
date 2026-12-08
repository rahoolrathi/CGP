import type { WaterDay, WaterDayDetail, WaterEntry, WaterOverview, WaterSettings } from './model';

export interface WaterRepository {
  overview(): Promise<WaterOverview>;
  /** The key stops a retried request logging the same drink twice. */
  add(ml: number, idempotencyKey: string): Promise<WaterEntry>;
  edit(entryId: string, ml: number): Promise<WaterEntry>;
  remove(entryId: string): Promise<void>;
  /** A past day's log (Qatar day, yyyy-MM-dd). */
  day(date: string): Promise<WaterDayDetail>;
  /** Daily totals from..to inclusive, at most 42 days. */
  history(from: string, to: string): Promise<WaterDay[]>;
  saveSettings(patch: Partial<WaterSettings>): Promise<WaterSettings>;
}
