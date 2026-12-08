import { z } from 'zod';
import { apiRequest } from '../../../shared/api';
import type { CaloriesRepository } from './CaloriesRepository';
import {
  CaloriesError,
  GOAL_RANGE,
  type CalorieKind,
  type CalorieSettings,
} from './model';

/*
 * API contract (under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   GET    /calories               -> CalorieOverview (today in Asia/Qatar)
 *   POST   /calories/entries       { kcal, kind } (Idempotency-Key) -> CalorieEntry
 *   DELETE /calories/entries/{id}  -> 204 (today's entries only)
 *   PATCH  /calories/settings      Partial<CalorieSettings> -> CalorieSettings
 */

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const kind = z.enum(['drink', 'snack', 'meal', 'other']);
const entry = z.object({
  id: z.string().min(1).max(64),
  kcal: z.number().int().min(10).max(3_000),
  kind,
  at: z.string().max(40),
});
const settings = z.object({
  goalKcal: z.number().int().min(1_000).max(GOAL_RANGE.max),
  reminders: z.boolean(),
});
const overview = z.object({
  date: day,
  entries: z.array(entry).max(100),
  week: z
    .array(
      z.object({
        date: day,
        kcal: z.number().int().nonnegative(),
        goalKcal: z.number().int().positive(),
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
    throw new CaloriesError('network');
  }
}

export class HttpCaloriesRepository implements CaloriesRepository {
  overview() {
    return call(() => apiRequest('GET', '/calories', overview));
  }

  add(kcal: number, kindValue: CalorieKind, idempotencyKey: string) {
    return call(() =>
      apiRequest('POST', '/calories/entries', entry, { kcal, kind: kindValue }, { idempotencyKey }),
    );
  }

  async remove(entryId: string) {
    await call(() =>
      apiRequest('DELETE', `/calories/entries/${encodeURIComponent(entryId)}`, empty),
    );
  }

  saveSettings(patch: Partial<CalorieSettings>) {
    return call(() =>
      apiRequest('PATCH', '/calories/settings', settings, settings.partial().parse(patch)),
    );
  }
}
