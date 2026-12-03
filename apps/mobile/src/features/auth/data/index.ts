import type { AuthRepository } from './AuthRepository';
import { FakeAuthRepository } from './FakeAuthRepository';
import { HttpAuthRepository } from './HttpAuthRepository';

/**
 * Picks the sign-in data source. Demo accounts are the default until the identity API ships;
 * set EXPO_PUBLIC_AUTH_SOURCE=api to use the real endpoints.
 */
function createRepository(): AuthRepository {
  if (process.env.EXPO_PUBLIC_AUTH_SOURCE === 'api') return new HttpAuthRepository();
  return new FakeAuthRepository();
}

export const authRepository: AuthRepository = createRepository();

export * from './model';
export type { AuthRepository } from './AuthRepository';
