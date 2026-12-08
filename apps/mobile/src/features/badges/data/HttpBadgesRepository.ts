import { z } from 'zod';
import { ApiError, apiRequest } from '../../../shared/api';
import type { BadgesRepository } from './BadgesRepository';
import {
  BadgeError,
  badgeCategories,
  badgeIcons,
  badgeStatuses,
  badgeTiers,
  badgeUnits,
} from './model';

/*
 * Planned API contract (under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   GET  /badges                    -> BadgeList
 *   POST /badges/{id}/seen          -> Badge
 *   POST /badges/{id}/share         -> 204 (Idempotency-Key)
 * Badges are awarded by a scheduled job, which also writes the coins to the ledger.
 */

const id = z.string().regex(/^[\w-]{1,64}$/);

const badge = z.object({
  id,
  category: z.enum(badgeCategories),
  tier: z.enum(badgeTiers),
  icon: z.enum(badgeIcons),
  coins: z.number().int().nonnegative(),
  status: z.enum(badgeStatuses),
  earnedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  progress: z.number().nonnegative(),
  target: z.number().positive(),
  unit: z.enum(badgeUnits),
});

const list = z.object({ badges: z.array(badge).max(500) });
const empty = z.unknown();

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) throw new BadgeError('notFound');
    throw new BadgeError('network');
  }
}

const path = (badgeId: string) => `/badges/${encodeURIComponent(badgeId)}`;

export class HttpBadgesRepository implements BadgesRepository {
  list() {
    return call(() => apiRequest('GET', '/badges', list));
  }

  markSeen(badgeId: string) {
    return call(() => apiRequest('POST', `${path(badgeId)}/seen`, badge, {}, { background: true }));
  }

  async share(badgeId: string, idempotencyKey: string) {
    await call(() => apiRequest('POST', `${path(badgeId)}/share`, empty, {}, { idempotencyKey }));
  }
}
