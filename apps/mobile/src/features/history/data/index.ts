import type { HistoryRepository } from './HistoryRepository';
import { HttpHistoryRepository } from './HttpHistoryRepository';

export const historyRepository: HistoryRepository = new HttpHistoryRepository();

export * from './model';
export type { HistoryRepository } from './HistoryRepository';
