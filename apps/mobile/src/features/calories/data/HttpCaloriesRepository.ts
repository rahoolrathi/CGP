import { z } from 'zod';
import { reminderTimesSchema } from '../../../shared/reminders/times';
import { apiRequest } from '../../../shared/api';
import type { CaloriesRepository } from './CaloriesRepository';
import {
  CaloriesError,
  GOAL_RANGE,
  NAME_MAX,
  type CalorieKind,
  type CalorieSettings,
} from './model';

/*
 * API contract (under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   GET    /calories               -> CalorieOverview (today in Asia/Qatar)
 *   POST   /calories/entries       { kcal, kind, name? } (Idempotency-Key) -> CalorieEntry
 *   PATCH  /calories/entries/{id}  { kcal, kind, name? } -> CalorieEntry (today only)
 *   DELETE /calories/entries/{id}  -> 204 (today's entries only)
 *   PATCH  /calories/settings      Partial<CalorieSettings> -> CalorieSettings
 *   GET    /calories/days/{date}   -> CalorieDayDetail (last year only)
 *   GET    /calories/history?from&to -> CalorieDay[] (at most 42 days)
 */

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const kind = z.enum(['drink', 'snack', 'meal', 'other']);
const entry = z.object({
  id: z.string().min(1).max(64),
  kcal: z.number().int().min(10).max(3_000),
  kind,
  name: z
    .string()
    .max(NAME_MAX)
    .nullish()
    .transform((v) => v ?? null),
  at: z.string().max(40),
});
const settings = z.object({
  goalKcal: z.number().int().min(1_000).max(GOAL_RANGE.max),
  reminders: z.boolean(),
  reminderTimes: reminderTimesSchema,
});
const calorieDay = z.object({
  date: day,
  kcal: z.number().int().nonnegative(),
  goalKcal: z.number().int().positive(),
});
const dayDetail = calorieDay.extend({ entries: z.array(entry).max(100) });
const overview = z.object({
  date: day,
  entries: z.array(entry).max(100),
  week: z.array(calorieDay).max(7),
  settings,
  streak: z.number().int().nonnegative(),
});
const empty = z.unknown();

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch {
    throw new CaloriesError('network');
  }
}

export class HttpCaloriesRepository implements CaloriesRepository {
  overview() {
    return call(() => apiRequest('GET', '/calories', overview));
  }

  add(kcal: number, kindValue: CalorieKind, name: string | null, idempotencyKey: string) {
    const body = { kcal, kind: kindValue, ...(name ? { name: name.slice(0, NAME_MAX) } : {}) };
    return call(() => apiRequest('POST', '/calories/entries', entry, body, { idempotencyKey }));
  }

  edit(entryId: string, kcal: number, kindValue: CalorieKind, name: string | null) {
    const body = { kcal, kind: kindValue, ...(name ? { name: name.slice(0, NAME_MAX) } : {}) };
    return call(() =>
      apiRequest('PATCH', `/calories/entries/${encodeURIComponent(entryId)}`, entry, body),
    );
  }

  async remove(entryId: string) {
    await call(() =>
      apiRequest('DELETE', `/calories/entries/${encodeURIComponent(entryId)}`, empty),
    );
  }

  day(date: string) {
    return call(() => apiRequest('GET', `/calories/days/${day.parse(date)}`, dayDetail));
  }

  history(from: string, to: string) {
    const query = `from=${day.parse(from)}&to=${day.parse(to)}`;
    return call(() => apiRequest('GET', `/calories/history?${query}`, z.array(calorieDay).max(42)));
  }

  saveSettings(patch: Partial<CalorieSettings>) {
    return call(() =>
      apiRequest('PATCH', '/calories/settings', settings, settings.partial().parse(patch)),
    );
  }
}
