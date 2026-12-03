/** Rejected outright. The server also checks breached-password lists; this is a quick hint. */
const COMMON = new Set([
  'password1234',
  'qwerty123456',
  '123456789012',
  'cgbsteps2026',
  'welcome12345',
  'password12345',
  'qatar2026qatar',
]);

export const MIN_PASSWORD_LENGTH = 12;

export interface PasswordCheck {
  /** 0 empty, 1 weak, 2 fair, 3 good, 4 strong. */
  score: 0 | 1 | 2 | 3 | 4;
  /** 0..1 progress toward the minimum length. */
  lengthShare: number;
  longEnough: boolean;
  common: boolean;
  notCommon: boolean;
  matches: boolean;
  mismatch: boolean;
  valid: boolean;
}

export function checkPassword(password: string, confirm: string): PasswordCheck {
  const common = COMMON.has(password.toLowerCase());
  let raw = Math.min(password.length / 16, 1) * 2;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) raw += 1;
  if (/\d/.test(password)) raw += 0.5;
  if (/[^A-Za-z0-9]/.test(password)) raw += 0.5;
  if (common) raw = 0.5;
  const score = (password ? Math.min(Math.round(raw), 4) : 0) as PasswordCheck['score'];
  const longEnough = password.length >= MIN_PASSWORD_LENGTH;
  const notCommon = password.length >= 8 && !common;
  const matches = confirm.length > 0 && confirm === password;
  const mismatch = confirm.length > 0 && confirm.length >= password.length && !matches;
  return {
    score,
    lengthShare: Math.min(password.length / MIN_PASSWORD_LENGTH, 1),
    longEnough,
    common,
    notCommon,
    matches,
    mismatch,
    valid: longEnough && notCommon && matches,
  };
}

export const isEmployeeId = (value: string) => /^CGB\d{4}$/.test(value.trim().toUpperCase());
export const isWorkEmail = (value: string) => /^[^\s@]+@cgb\.qa$/i.test(value.trim());

/** a•••d@cgb.qa */
export function maskEmail(email: string): string {
  const [local = '', domain = 'cgb.qa'] = email.trim().split('@');
  return `${local.slice(0, 1)}•••${local.slice(-1)}@${domain}`;
}
