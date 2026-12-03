import type { BadgesRepository } from './BadgesRepository';
import { FakeBadgesRepository } from './FakeBadgesRepository';
import { HttpBadgesRepository } from './HttpBadgesRepository';

/**
 * Picks the badges data source. Fake data is the default until the backend ships;
 * set EXPO_PUBLIC_BADGES_SOURCE=api to use the real endpoints.
 */
function createRepository(): BadgesRepository {
  if (process.env.EXPO_PUBLIC_BADGES_SOURCE === 'api') return new HttpBadgesRepository();
  return new FakeBadgesRepository();
}

export const badgesRepository: BadgesRepository = createRepository();

export * from './model';
export type { BadgesRepository } from './BadgesRepository';
