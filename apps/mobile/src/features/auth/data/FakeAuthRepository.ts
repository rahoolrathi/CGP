import { getCurrentEmployee } from '../../identity/currentEmployee';
import type { AuthRepository } from './AuthRepository';
import { AuthError, type VerificationPurpose } from './model';
import type { SessionEmployee } from './session';

/*
 * Demo data until the identity API ships. Matches the design prototype:
 *   Employee IDs CGB1001, CGB1002, CGB1003 · password Walk2Work#2026
 *   Any 6-digit code works, except 000000 which is always wrong.
 */
const ROSTER: Record<string, SessionEmployee> = {
  CGB1001: {
    id: '01a21dae-68f5-7925-be25-3cb1d770824b',
    employeeId: 'CGB1001',
    fullName: 'Ahmed Al-Thani',
    departmentName: 'Finance',
    email: 'ahmed.althani@cgb.qa',
  },
  CGB1002: {
    id: '01a21dae-68f5-7925-be25-3cb1d770824c',
    employeeId: 'CGB1002',
    fullName: 'Fatima Al-Kuwari',
    departmentName: 'Human Resources',
    email: 'fatima.alkuwari@cgb.qa',
  },
  CGB1003: {
    id: '01a21dae-68f5-7925-be25-3cb1d770824d',
    employeeId: 'CGB1003',
    fullName: 'Omar Haddad',
    departmentName: 'IT',
    email: 'omar.haddad@cgb.qa',
  },
};

const DEMO_PASSWORD = 'Walk2Work#2026';
const WRONG_CODE = '000000';
const MAX_FAILS = 3;
const LOCK_MS = 15 * 60 * 1000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class FakeAuthRepository implements AuthRepository {
  private passwords = new Map(Object.keys(ROSTER).map((id) => [id, DEMO_PASSWORD]));
  private fails = new Map<string, number>();
  private lockedUntil = new Map<string, number>();
  private tickets = new Map<string, string>();

  async signIn(employeeId: string, password: string) {
    await wait(700);
    const id = employeeId.trim().toUpperCase();
    const until = this.lockedUntil.get(id) ?? 0;
    if (until > Date.now()) throw new AuthError('locked', Math.ceil((until - Date.now()) / 1000));

    const employee = ROSTER[id];
    if (employee && this.passwords.get(id) === password) {
      this.fails.delete(id);
      return { employee };
    }
    const fails = (this.fails.get(id) ?? 0) + 1;
    this.fails.set(id, fails);
    if (fails >= MAX_FAILS) {
      this.fails.delete(id);
      this.lockedUntil.set(id, Date.now() + LOCK_MS);
      throw new AuthError('locked', LOCK_MS / 1000);
    }
    throw new AuthError('invalid');
  }

  async sendCode() {
    await wait(700);
  }

  async verifyCode(_purpose: VerificationPurpose, employeeId: string, email: string, code: string) {
    await wait(750);
    const employee = ROSTER[employeeId.trim().toUpperCase()];
    const matches = employee?.email.toLowerCase() === email.trim().toLowerCase();
    // No code was sent when the details don't match, so every code is simply wrong.
    if (!employee || !matches || code === WRONG_CODE) throw new AuthError('wrongCode');
    const ticket = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
    this.tickets.set(ticket, employee.employeeId);
    return { ticket };
  }

  async createAccount(ticket: string, password: string) {
    await wait(800);
    const employee = ROSTER[this.spend(ticket)];
    if (!employee) throw new AuthError('expired');
    this.passwords.set(employee.employeeId, password);
    return { employee };
  }

  async resetPassword(ticket: string, password: string) {
    await wait(800);
    this.passwords.set(this.spend(ticket), password);
  }

  async changePassword(current: string, next: string) {
    await wait(700);
    const id = getCurrentEmployee().employeeId;
    if (this.passwords.get(id) !== current) throw new AuthError('invalid');
    this.passwords.set(id, next);
  }

  async signOut() {
    await wait(150);
  }

  private spend(ticket: string): string {
    const id = this.tickets.get(ticket);
    this.tickets.delete(ticket);
    if (!id) throw new AuthError('expired');
    return id;
  }
}
