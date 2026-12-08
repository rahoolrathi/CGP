import { z } from 'zod';

/** Reminder times are "HH:mm" in Qatar time; the server keeps the same rules. */
export const REMINDER_MAX = 8;
export const REMINDER_STEP_MINUTES = 5;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const reminderTimesSchema = z.array(z.string().regex(TIME)).max(REMINDER_MAX);

export function toMinutes(time: string): number {
  const [h = '0', m = '0'] = time.split(':');
  return Number(h) * 60 + Number(m);
}

export function fromMinutes(minutes: number): string {
  const day = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(day / 60);
  const m = day % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Sorted, without duplicates. */
export function normalizeTimes(times: readonly string[]): string[] {
  return [...new Set(times)].sort((a, b) => toMinutes(a) - toMinutes(b));
}

/** "13:30" → "1:30 PM" / "1:30 م", in the app language. */
export function formatTime(time: string, language: string): string {
  const minutes = toMinutes(time);
  return new Intl.DateTimeFormat(language, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(Date.UTC(2000, 0, 1, Math.floor(minutes / 60), minutes % 60));
}

/** A free slot for a new reminder: an hour after the last one, or the first gap. */
export function suggestTime(times: readonly string[]): string {
  const taken = new Set(times.map(toMinutes));
  const last = times.length ? toMinutes(times[times.length - 1] ?? '12:00') : 9 * 60;
  for (let i = 1; i < 24 * 4; i++) {
    const candidate = (last + i * 60) % 1440;
    if (!taken.has(candidate)) return fromMinutes(candidate);
  }
  return '12:00';
}
