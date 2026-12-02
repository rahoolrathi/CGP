import { z } from 'zod';
import { ApiError, apiRequest } from '../../../shared/api';
import type { HistoryRepository } from './HistoryRepository';
import { badgeIcons, badgeTiers, HistoryError, historyErrorCodes } from './model';

/*
 * Planned API contract (all under /api/v1, JSON, RFC 7807 errors with a `code`).
 * "me" is the signed-in employee from the access token, so no id can be swapped (no IDOR),
 * and "hide my steps" does not apply: people always see their own history.
 *   GET  /me/history/summary                         -> HistorySummary
 *   GET  /me/history/days?from=yyyy-MM-dd&to=...     -> HistoryDay[]  (max 62 days per call)
 *   POST /me/streak/rewards/{days}/collect  (Idempotency-Key) -> CollectResult
 * Responses are validated with Zod, so a contract drift fails loudly instead of rendering junk.
 */

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const daySchema = z.object({
  date: isoDay,
  steps: z.number().int().nonnegative(),
  distanceMeters: z.number().nonnegative(),
  activeMinutes: z.number().nonnegative(),
  caloriesKcal: z.number().nonnegative(),
  isFlagged: z.boolean(),
});

const streakSchema = z.object({
  current: z.number().int().nonnegative(),
  best: z.number().int().nonnegative(),
  lastSevenDays: z.array(z.object({ date: isoDay, reached: z.boolean() })),
  milestones: z.array(
    z.object({
      days: z.number().int().positive(),
      reward: z.number().int().nonnegative(),
      status: z.enum(['collected', 'ready', 'locked']),
    }),
  ),
});

const badgeSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9]{1,40}$/),
  icon: z.enum(badgeIcons),
  tier: z.enum(badgeTiers),
  earnedOn: isoDay.nullable(),
  progress: z.number().nonnegative(),
  target: z.number().positive(),
  unit: z.enum(['days', 'steps', 'km']),
});

const summarySchema = z.object({
  today: isoDay,
  firstDay: isoDay,
  goals: z.object({
    steps: z.number().positive(),
    distance: z.number().positive(),
    active: z.number().positive(),
    calories: z.number().positive(),
  }),
  coinBalance: z.number().int().nonnegative(),
  streak: streakSchema,
  badges: z.array(badgeSchema),
});

const collectSchema = z.object({
  coinBalance: z.number().int().nonnegative(),
  streak: streakSchema,
});

function toHistoryError(error: unknown): HistoryError {
  if (error instanceof ApiError) {
    const code = historyErrorCodes.find((c) => c === error.code);
    return new HistoryError(code ?? 'unknown');
  }
  return new HistoryError(error instanceof TypeError ? 'network' : 'unknown');
}

async function call<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    throw toHistoryError(error);
  }
}

export class HttpHistoryRepository implements HistoryRepository {
  getSummary() {
    return call(() => apiRequest('GET', '/me/history/summary', summarySchema));
  }

  listDays(from: string, to: string) {
    const query = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    return call(() => apiRequest('GET', `/me/history/days?${query}`, z.array(daySchema)));
  }

  collectStreakReward(days: number, idempotencyKey: string) {
    return call(() =>
      apiRequest('POST', `/me/streak/rewards/${days}/collect`, collectSchema, undefined, {
        idempotencyKey,
      }),
    );
  }
}
