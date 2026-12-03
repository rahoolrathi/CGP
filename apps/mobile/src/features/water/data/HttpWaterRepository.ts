import { z } from 'zod';
import { apiRequest } from '../../../shared/api';
import type { WaterRepository } from './WaterRepository';
import { AMOUNT_RANGE, GOAL_RANGE, WaterError, type WaterSettings } from './model';

/*
 * Planned API contract (under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   GET    /water                -> WaterOverview (today in Asia/Qatar)
 *   POST   /water/entries        { ml } (Idempotency-Key) -> WaterEntry
 *   DELETE /water/entries/{id}   -> 204 (today's entries only)
 *   PATCH  /water/settings       Partial<WaterSettings> -> WaterSettings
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
});
const overview = z.object({
  date: day,
  entries: z.array(entry).max(200),
  week: z
    .array(
      z.object({
        date: day,
        ml: z.number().int().nonnegative(),
        goalMl: z.number().int().positive(),
      }),
    )
    .max(7),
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

  async remove(entryId: string) {
    await call(() => apiRequest('DELETE', `/water/entries/${encodeURIComponent(entryId)}`, empty));
  }

  saveSettings(patch: Partial<WaterSettings>) {
    return call(() =>
      apiRequest('PATCH', '/water/settings', settings, settings.partial().parse(patch)),
    );
  }
}
