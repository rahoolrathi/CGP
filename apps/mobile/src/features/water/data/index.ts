import { FakeWaterRepository } from './FakeWaterRepository';
import { HttpWaterRepository } from './HttpWaterRepository';
import type { WaterRepository } from './WaterRepository';

/** Demo data by default; EXPO_PUBLIC_WATER_SOURCE=api uses the real endpoints. */
function createRepository(): WaterRepository {
  if (process.env.EXPO_PUBLIC_WATER_SOURCE === 'api') return new HttpWaterRepository();
  return new FakeWaterRepository();
}

export const waterRepository: WaterRepository = createRepository();

export * from './model';
export type { WaterRepository } from './WaterRepository';
