import { FakeHistoryRepository } from './FakeHistoryRepository';
import type { HistoryRepository } from './HistoryRepository';
import { HttpHistoryRepository } from './HttpHistoryRepository';

/**
 * Picks the History data source. Fake data is the default until the backend ships;
 * set EXPO_PUBLIC_HISTORY_SOURCE=api to use the real endpoints. No screen code changes.
 */
function createRepository(): HistoryRepository {
  if (process.env.EXPO_PUBLIC_HISTORY_SOURCE === 'api') return new HttpHistoryRepository();
  return new FakeHistoryRepository();
}

export const historyRepository: HistoryRepository = createRepository();

export * from './model';
export type { HistoryRepository } from './HistoryRepository';
