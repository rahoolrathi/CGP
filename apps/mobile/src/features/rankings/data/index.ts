import { getCurrentEmployee, perEmployee } from '../../identity/currentEmployee';
import { FakeRankingsRepository } from './FakeRankingsRepository';
import { HttpRankingsRepository } from './HttpRankingsRepository';
import type { RankingsRepository } from './RankingsRepository';

/**
 * Picks the Rankings data source. Fake data is the default until the backend ships;
 * set EXPO_PUBLIC_RANKINGS_SOURCE=api to use the real endpoints. No screen code changes.
 */
function createRepository(): RankingsRepository {
  if (process.env.EXPO_PUBLIC_RANKINGS_SOURCE === 'api') return new HttpRankingsRepository();
  return new FakeRankingsRepository(getCurrentEmployee());
}

export const rankingsRepository: RankingsRepository = perEmployee(createRepository);

export * from './model';
export type { RankingsRepository } from './RankingsRepository';
