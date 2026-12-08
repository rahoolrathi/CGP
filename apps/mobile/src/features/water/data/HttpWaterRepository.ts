import { z } from 'zod';
import { reminderTimesSchema } from '../../../shared/reminders/times';
import { apiRequest } from '../../../shared/api';
import type { WaterRepository } from './WaterRepository';
import { AMOUNT_RANGE, GOAL_RANGE, WaterError, type WaterSettings } from './model';

/*
 * Planned API contract (under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   GET    /water                -> WaterOverview (today in Asia/Qatar)
 *   POST   /water/entries        { ml } (Idempotency-Key) -> WaterEntry
 *   PATCH  /water/entries/{id}   { ml } -> WaterEntry (today's entries only)
 *   DELETE /water/entries/{id}   -> 204 (today's entries only)
 *   PATCH  /water/settings       Partial<WaterSettings> -> WaterSettings
 *   GET    /water/days/{date}    -> WaterDayDetail (last year only)
 *   GET    /water/history?from&to -> WaterDay[] (at most 42 days)
 */

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const entry = z.object({
  id: z.string().min(1).max(64),
  ml: z.number().int().min(AMOUNT_RANGE.min).max(AMOUNT_RANGE.max),
  at: z.string().max(40),
});
const settings = z.object({
  goalMl: z.number().int().min(GOAL_RANGE.min).max(GOAL_RANGE.max),
  reminders: z.boolean(),
  reminderTimes: reminderTimesSchema,
});
const waterDay = z.object({
  date: day,
  ml: z.number().int().nonnegative(),
  goalMl: z.number().int().positive(),
});
const dayDetail = waterDay.extend({ entries: z.array(entry).max(200) });
const overview = z.object({
  date: day,
  entries: z.array(entry).max(200),
  week: z.array(waterDay).max(7),
  settings,
  streak: z.number().int().nonnegative(),
});
const empty = z.unknown();

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch {
    throw new WaterError('network');
  }
}

export class HttpWaterRepository implements WaterRepository {
  overview() {
    return call(() => apiRequest('GET', '/water', overview));
  }

  add(ml: number, idempotencyKey: string) {
    return call(() => apiRequest('POST', '/water/entries', entry, { ml }, { idempotencyKey }));
  }

  edit(entryId: string, ml: number) {
    return call(() =>
      apiRequest('PATCH', `/water/entries/${encodeURIComponent(entryId)}`, entry, { ml }),
    );
  }

  async remove(entryId: string) {
    await call(() => apiRequest('DELETE', `/water/entries/${encodeURIComponent(entryId)}`, empty));
  }

  day(date: string) {
    return call(() => apiRequest('GET', `/water/days/${day.parse(date)}`, dayDetail));
  }

  history(from: string, to: string) {
    const query = `from=${day.parse(from)}&to=${day.parse(to)}`;
    return call(() => apiRequest('GET', `/water/history?${query}`, z.array(waterDay).max(42)));
  }

  saveSettings(patch: Partial<WaterSettings>) {
    return call(() =>
      apiRequest('PATCH', '/water/settings', settings, settings.partial().parse(patch)),
    );
  }
}
