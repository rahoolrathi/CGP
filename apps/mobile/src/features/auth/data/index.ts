import { setSessionExpiredHandler } from '../../../shared/authTokens';
import type { AuthRepository } from './AuthRepository';
import { HttpAuthRepository } from './HttpAuthRepository';
import { sessionEnd } from './sessionEnd';

export const authRepository: AuthRepository = new HttpAuthRepository();

// When the server stops accepting this phone's session, go back to Sign in and say so.
setSessionExpiredHandler(() => sessionEnd.end('expired'));

export * from './model';
export type { AuthRepository } from './AuthRepository';
