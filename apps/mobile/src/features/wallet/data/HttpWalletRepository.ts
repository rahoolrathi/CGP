import { z } from 'zod';
import { apiRequest } from '../../../shared/api';
import type { WalletRepository } from './WalletRepository';
import { coinEntryKinds, type WalletQuery } from './model';

/*
 * Planned API contract (under /api/v1, JSON, RFC 7807 errors):
 *   GET /wallet/entries?range=&source=&flow=&cursor=&limit= -> WalletPage
 * Entries are read from the append-only coin ledger, newest first. The balance and the
 * earned/spent totals are worked out by the server; "day" means the Qatar calendar day.
 */

const count = z.number().int().nonnegative();
const name = z.string().min(1).max(120);

const entry = z.object({
  id: z.string().regex(/^[\w-]{1,64}$/),
  kind: z.enum(coinEntryKinds),
  amount: z
    .number()
    .int()
    .refine((n) => n !== 0),
  occurredAt: z.string().datetime({ offset: true }),
  balanceAfter: count,
  subject: name.nullable(),
  place: z.number().int().positive().nullable(),
  days: z.number().int().positive().nullable(),
});

const page = z.object({
  summary: z.object({
    balance: count,
    dailyGiftCap: count,
    givenToday: count,
    earned: count,
    spent: count,
  }),
  entries: z.array(entry).max(100),
  nextCursor: z.string().max(200).nullable(),
});

export class HttpWalletRepository implements WalletRepository {
  page(query: WalletQuery, cursor: string | null, limit: number) {
    const params = new URLSearchParams({
      range: query.range,
      source: query.source,
      flow: query.flow,
      limit: String(limit),
    });
    if (cursor) params.set('cursor', cursor);
    return apiRequest('GET', `/wallet/entries?${params.toString()}`, page);
  }
}
