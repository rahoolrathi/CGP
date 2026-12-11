import type { SessionEmployee } from './session';

/** Why a code is being sent: to create an account, or to reset a forgotten password. */
export type VerificationPurpose = 'signUp' | 'reset';

export type AuthErrorCode =
  | 'invalid'
  | 'locked'
  | 'wrongCode'
  | 'expired'
  | 'weakPassword'
  | 'breachedPassword'
  | 'network';

export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    /** For `locked`: seconds until sign-in is allowed again. */
    readonly retryAfterSeconds = 0,
  ) {
    super(code);
    this.name = 'AuthError';
  }
}

export interface SignInResult {
  employee: SessionEmployee;
}

/** Proof that the email code was right; spent by the next step. */
export interface VerificationTicket {
  ticket: string;
}

/** Wrong codes allowed before a new code is needed. */
export const MAX_CODE_TRIES = 5;
/** Seconds before "Resend" is allowed again. */
export const RESEND_SECONDS = 30;
/** Seconds a code stays valid. */
export const CODE_LIFETIME_SECONDS = 600;
export const CODE_LENGTH = 6;
