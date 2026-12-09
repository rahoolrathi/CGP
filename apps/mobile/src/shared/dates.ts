/**
 * Calendar maths on Qatar days written as `yyyy-MM-dd`. Everything runs in UTC so the
 * phone's own time zone can never shift a day. Weeks start on Sunday, as in Qatar.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const QATAR_OFFSET_MS = 3 * 60 * 60 * 1000;

export function toUtc(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(date: string): number {
  return new Date(toUtc(date)).getUTCDay();
}

export function startOfWeek(date: string): string {
  return addDays(date, -weekday(date));
}

export interface MonthRef {
  year: number;
  /** 0 = January. */
  month: number;
}

export function monthOf(date: string): MonthRef {
  const d = new Date(toUtc(date));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

export function shiftMonth({ year, month }: MonthRef, by: number): MonthRef {
  const total = year * 12 + month + by;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
}

export function compareMonths(a: MonthRef, b: MonthRef): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

export function firstOfMonth({ year, month }: MonthRef): string {
  return fromUtc(Date.UTC(year, month, 1));
}

export function daysInMonth({ year, month }: MonthRef): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function dayOfMonth(date: string): number {
  return Number(date.slice(8, 10));
}

/** Today in Qatar (UTC+3 all year). */
export function qatarToday(now = new Date()): string {
  return fromUtc(now.getTime() + QATAR_OFFSET_MS);
}

/** Formats a day for display without letting the device time zone move it. */
export function formatDay(date: string, language: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(
    new Date(toUtc(date)),
  );
}

/** The hour (0-23) in Qatar, whatever the phone's time zone. */
export function qatarHour(now = new Date()): number {
  return new Date(now.getTime() + QATAR_OFFSET_MS).getUTCHours();
}

/** A clock time in Qatar time, like the server's days, whatever the phone's time zone. */
export function formatQatarTime(at: string | number | Date, language: string): string {
  const ms = at instanceof Date ? at.getTime() : typeof at === 'number' ? at : Date.parse(at);
  return new Intl.DateTimeFormat(language, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(ms + QATAR_OFFSET_MS));
}

/** Any date/time format, shown in Qatar time whatever the phone's time zone. */
export function formatInQatar(
  at: Date,
  language: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(
    new Date(at.getTime() + QATAR_OFFSET_MS),
  );
}
