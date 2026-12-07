import { perEmployee } from '../../identity/currentEmployee';
import { HttpRankingsRepository } from './HttpRankingsRepository';
import type { RankingsRepository } from './RankingsRepository';

/** The API, rebuilt per signed-in employee so cached state never leaks between accounts. */
export const rankingsRepository: RankingsRepository = perEmployee(
  () => new HttpRankingsRepository(),
);

export * from './model';
export type { RankingsRepository } from './RankingsRepository';
