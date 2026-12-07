import { perEmployee } from '../../identity/currentEmployee';
import type { ChallengesRepository } from './ChallengesRepository';
import { HttpChallengesRepository } from './HttpChallengesRepository';

/** The API, rebuilt per signed-in employee so cached state never leaks between accounts. */
export const challengesRepository: ChallengesRepository = perEmployee(
  () => new HttpChallengesRepository(),
);

export * from './model';
export type { ChallengesRepository } from './ChallengesRepository';
