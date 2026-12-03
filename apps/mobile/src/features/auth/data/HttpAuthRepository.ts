import { z } from 'zod';
import { ApiError, apiRequest } from '../../../shared/api';
import type { AuthRepository } from './AuthRepository';
import { AuthError, type VerificationPurpose } from './model';

/*
 * Planned API contract (under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   POST /auth/sign-in                 { employeeId, password }            -> SignInResult
 *   POST /auth/codes                   { purpose, employeeId, email }      -> 202 (always)
 *   POST /auth/codes/verify            { purpose, employeeId, email, code } -> { ticket }
 *   POST /auth/accounts                { ticket, password }                -> SignInResult
 *   POST /auth/password-reset          { ticket, password }                -> 204
 *   POST /auth/password              { current, next }                   -> 204
 *   POST /auth/sign-out                                                    -> 204
 * Tokens: the server also returns a short-lived access token and a rotating refresh token.
 * They go to the secure store (expo-secure-store) when this source is switched on, never MMKV.
 * Errors: 401 invalid, 423 locked (Retry-After), 400 code `wrongCode`, 410 expired.
 */

const employee = z.object({
  id: z.string().min(1).max(64),
  employeeId: z.string().min(1).max(32),
  fullName: z.string().min(1).max(120),
  departmentName: z.string().max(120),
  email: z.string().max(254),
});
const signInResult = z.object({ employee });
const ticket = z.object({ ticket: z.string().min(16).max(512) });
const empty = z.unknown();

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!(error instanceof ApiError)) throw new AuthError('network');
    if (error.status === 401) throw new AuthError('invalid');
    if (error.status === 423) throw new AuthError('locked', 15 * 60);
    if (error.status === 410) throw new AuthError('expired');
    if (error.status === 400 && error.code === 'wrongCode') throw new AuthError('wrongCode');
    throw new AuthError('network');
  }
}

export class HttpAuthRepository implements AuthRepository {
  signIn(employeeId: string, password: string) {
    return call(() => apiRequest('POST', '/auth/sign-in', signInResult, { employeeId, password }));
  }

  async sendCode(purpose: VerificationPurpose, employeeId: string, email: string) {
    await call(() => apiRequest('POST', '/auth/codes', empty, { purpose, employeeId, email }));
  }

  verifyCode(purpose: VerificationPurpose, employeeId: string, email: string, code: string) {
    return call(() =>
      apiRequest('POST', '/auth/codes/verify', ticket, { purpose, employeeId, email, code }),
    );
  }

  createAccount(value: string, password: string) {
    return call(() =>
      apiRequest('POST', '/auth/accounts', signInResult, { ticket: value, password }),
    );
  }

  async resetPassword(value: string, password: string) {
    await call(() =>
      apiRequest('POST', '/auth/password-reset', empty, { ticket: value, password }),
    );
  }

  async changePassword(current: string, next: string) {
    await call(() => apiRequest('POST', '/auth/password', empty, { current, next }));
  }

  async signOut() {
    await call(() => apiRequest('POST', '/auth/sign-out', empty, {}));
  }
}
