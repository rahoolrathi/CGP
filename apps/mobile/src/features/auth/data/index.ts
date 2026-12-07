import { setSessionExpiredHandler } from '../../../shared/authTokens';
import type { AuthRepository } from './AuthRepository';
import { HttpAuthRepository } from './HttpAuthRepository';
import { sessionActions } from './session';

export const authRepository: AuthRepository = new HttpAuthRepository();

// When the server stops accepting this phone's session, go back to Sign in.
setSessionExpiredHandler(() => sessionActions.signOut());

export * from './model';
export type { AuthRepository } from './AuthRepository';
