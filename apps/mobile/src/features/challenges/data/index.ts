import { getCurrentEmployee, perEmployee } from '../../identity/currentEmployee';
import type { ChallengesRepository } from './ChallengesRepository';
import { FakeChallengesRepository } from './FakeChallengesRepository';
import { HttpChallengesRepository } from './HttpChallengesRepository';

/**
 * Picks the Challenges data source. Fake data is the default until the backend ships;
 * set EXPO_PUBLIC_CHALLENGES_SOURCE=api to use the real endpoints. No screen code changes.
 */
function createRepository(): ChallengesRepository {
  if (process.env.EXPO_PUBLIC_CHALLENGES_SOURCE === 'api') return new HttpChallengesRepository();
  return new FakeChallengesRepository(getCurrentEmployee());
}

export const challengesRepository: ChallengesRepository = perEmployee(createRepository);

export * from './model';
export type { ChallengesRepository } from './ChallengesRepository';
