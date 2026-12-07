import { HttpWaterRepository } from './HttpWaterRepository';
import type { WaterRepository } from './WaterRepository';

export const waterRepository: WaterRepository = new HttpWaterRepository();

export * from './model';
export type { WaterRepository } from './WaterRepository';
