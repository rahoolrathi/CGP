import type { WaterEntry, WaterOverview, WaterSettings } from './model';

export interface WaterRepository {
  overview(): Promise<WaterOverview>;
  /** The key stops a retried request logging the same drink twice. */
  add(ml: number, idempotencyKey: string): Promise<WaterEntry>;
  remove(entryId: string): Promise<void>;
  saveSettings(patch: Partial<WaterSettings>): Promise<WaterSettings>;
}
