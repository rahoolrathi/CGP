import { z } from 'zod';
import { ApiError, apiRequest } from '../../../shared/api';
import { clearTokens, saveTokens, tokenResponseSchema } from '../../../shared/authTokens';
import type { AuthRepository } from './AuthRepository';
import { biometric } from './biometric';
import { AuthError, type VerificationPurpose } from './model';

/*
 * API contract (under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   POST /auth/sign-in                 { employeeId, password }            -> SignInResult
 *   POST /auth/codes                   { purpose, employeeId, email }      -> 202 (always)
 *   POST /auth/codes/verify            { purpose, employeeId, email, code } -> { ticket }
 *   POST /auth/accounts                { ticket, password }                -> SignInResult
 *   POST /auth/password-reset          { ticket, password }                -> 204
 *   POST /auth/password              { current, next }                   -> 204
 *   POST /auth/sign-out                                                    -> 204
 * Tokens: sign-in and account creation also return a short-lived access token and a rotating
 * refresh token. They go to shared/authTokens (memory and the OS keystore), never MMKV.
 * Errors: 401 invalid, 423 locked (Retry-After), 400 code `wrongCode`, `weak_password` or
 * `breached_password`, 410 expired.
 */

const employee = z.object({
  id: z.string().min(1).max(64),
  employeeId: z.string().min(1).max(32),
  fullName: z.string().min(1).max(120),
  departmentName: z.string().max(120),
  email: z
    .string()
    .max(254)
    .nullable()
    .transform((value) => value ?? ''),
});
const signInResult = tokenResponseSchema.extend({ employee });

/** Keeps the tokens and hands the screens only the employee. */
async function startSession(result: z.infer<typeof signInResult>) {
  await saveTokens(result);
  return { employee: result.employee };
}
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
    if (error.status === 400 && error.code === 'weak_password') throw new AuthError('weakPassword');
    if (error.status === 400 && error.code === 'breached_password') {
      throw new AuthError('breachedPassword');
    }
    throw new AuthError('network');
  }
}

export class HttpAuthRepository implements AuthRepository {
  async signIn(employeeId: string, password: string) {
    const result = await call(() =>
      apiRequest(
        'POST',
        '/auth/sign-in',
        signInResult,
        { employeeId, password },
        { anonymous: true },
      ),
    );
    return startSession(result);
  }

  async sendCode(purpose: VerificationPurpose, employeeId: string, email: string) {
    await call(() =>
      apiRequest('POST', '/auth/codes', empty, { purpose, employeeId, email }, { anonymous: true }),
    );
  }

  verifyCode(purpose: VerificationPurpose, employeeId: string, email: string, code: string) {
    return call(() =>
      apiRequest(
        'POST',
        '/auth/codes/verify',
        ticket,
        { purpose, employeeId, email, code },
        { anonymous: true },
      ),
    );
  }

  async createAccount(value: string, password: string) {
    const result = await call(() =>
      apiRequest(
        'POST',
        '/auth/accounts',
        signInResult,
        { ticket: value, password },
        { anonymous: true },
      ),
    );
    return startSession(result);
  }

  async resetPassword(value: string, password: string) {
    await call(() =>
      apiRequest(
        'POST',
        '/auth/password-reset',
        empty,
        { ticket: value, password },
        { anonymous: true },
      ),
    );
    // The password behind the fingerprint is now wrong.
    await biometric.disable(true);
  }

  async changePassword(current: string, next: string) {
    await call(() => apiRequest('POST', '/auth/password', empty, { current, next }));
    await biometric.disable(true);
  }

  async signOut() {
    try {
      await call(() => apiRequest('POST', '/auth/sign-out', empty, {}));
    } finally {
      await clearTokens();
    }
  }
}
