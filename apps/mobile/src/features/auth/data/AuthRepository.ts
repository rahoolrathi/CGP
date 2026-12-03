import type { SignInResult, VerificationPurpose, VerificationTicket } from './model';

/**
 * Sign-in and account recovery. Every method that takes an Employee ID answers the same way
 * whether or not the account exists, so the app never reveals who works at CGB.
 */
export interface AuthRepository {
  signIn(employeeId: string, password: string): Promise<SignInResult>;
  /** Emails a code if the ID and work email match the roster. Resolves either way. */
  sendCode(purpose: VerificationPurpose, employeeId: string, email: string): Promise<void>;
  verifyCode(
    purpose: VerificationPurpose,
    employeeId: string,
    email: string,
    code: string,
  ): Promise<VerificationTicket>;
  createAccount(ticket: string, password: string): Promise<SignInResult>;
  resetPassword(ticket: string, password: string): Promise<void>;
  /** For the signed-in employee. Fails with `invalid` if the current password is wrong. */
  changePassword(current: string, next: string): Promise<void>;
  signOut(): Promise<void>;
}
