import { FakeProfileRepository } from './FakeProfileRepository';
import { HttpProfileRepository } from './HttpProfileRepository';
import type { ProfileRepository } from './ProfileRepository';

/** Demo data by default; EXPO_PUBLIC_PROFILE_SOURCE=api uses the real endpoints. */
function createRepository(): ProfileRepository {
  if (process.env.EXPO_PUBLIC_PROFILE_SOURCE === 'api') return new HttpProfileRepository();
  return new FakeProfileRepository();
}

export const profileRepository: ProfileRepository = createRepository();

export * from './model';
export type { ProfileRepository } from './ProfileRepository';
