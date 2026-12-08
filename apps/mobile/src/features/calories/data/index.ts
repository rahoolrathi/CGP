import { HttpCaloriesRepository } from './HttpCaloriesRepository';
import type { CaloriesRepository } from './CaloriesRepository';

export const caloriesRepository: CaloriesRepository = new HttpCaloriesRepository();

export * from './model';
export type { CaloriesRepository } from './CaloriesRepository';
