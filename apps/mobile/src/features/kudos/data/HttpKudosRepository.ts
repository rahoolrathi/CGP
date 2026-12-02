import { z } from 'zod';
import { ApiError, apiRequest } from '../../../shared/api';
import type { KudosRepository } from './KudosRepository';
import {
  feedFilters,
  KudosError,
  kudosValues,
  reactionKinds,
  stickerIds,
  type FeedFilter,
  type KudosErrorCode,
  type NewKudos,
  type ReactionKind,
} from './model';

/*
 * Planned API contract (all under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   GET    /kudos/wallet                         -> Wallet
 *   GET    /kudos/directory                      -> Directory
 *   GET    /kudos/feed?filter=all&cursor=...     -> Page<KudosPost>
 *   POST   /kudos                (Idempotency-Key) NewKudos -> KudosPost
 *   PUT    /kudos/{id}/reactions/{kind}          -> 204
 *   DELETE /kudos/{id}/reactions/{kind}          -> 204
 *   POST   /kudos/{id}/comments                  { text } -> KudosComment
 *   POST   /kudos/{id}/gifts     (Idempotency-Key) { amount } -> KudosPost
 * Responses are validated with Zod, so a contract drift fails loudly instead of rendering junk.
 */

const colleagueSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  departmentId: z.string(),
  departmentName: z.string(),
});

const commentSchema = z.object({
  id: z.string(),
  author: colleagueSchema,
  text: z.string(),
  createdAt: z.string(),
});

const postSchema = z.object({
  id: z.string(),
  author: colleagueSchema,
  recipients: z.array(colleagueSchema),
  value: z.enum(kudosValues),
  message: z.string(),
  sticker: z.enum(stickerIds).nullable(),
  coins: z.number().int().nonnegative(),
  gifterCount: z.number().int().nonnegative(),
  createdAt: z.string(),
  reactions: z.object({ clap: z.number(), love: z.number(), fire: z.number() }),
  myReactions: z.array(z.enum(reactionKinds)),
  comments: z.array(commentSchema),
});

const walletSchema = z.object({
  balance: z.number().int(),
  dailyGiftCap: z.number().int(),
  givenToday: z.number().int(),
});

const directorySchema = z.object({
  departments: z.array(z.object({ id: z.string(), name: z.string() })),
  colleagues: z.array(colleagueSchema),
});

const pageSchema = z.object({ items: z.array(postSchema), nextCursor: z.string().nullable() });
const empty = z.undefined();

const knownCodes: readonly KudosErrorCode[] = [
  'dailyCapReached',
  'selfGift',
  'tooManyRecipients',
  'invalidInput',
];

/** Turns API failures into the error codes the screens already understand. */
async function call<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (error instanceof ApiError) {
      const code = knownCodes.find((c) => c === error.code);
      throw new KudosError(code ?? 'invalidInput');
    }
    throw new KudosError('network');
  }
}

export class HttpKudosRepository implements KudosRepository {
  getWallet() {
    return call(() => apiRequest('GET', '/kudos/wallet', walletSchema));
  }

  getDirectory() {
    return call(() => apiRequest('GET', '/kudos/directory', directorySchema));
  }

  listFeed(filter: FeedFilter, cursor?: string | null) {
    const params = new URLSearchParams({ filter: feedFilters.includes(filter) ? filter : 'all' });
    if (cursor) params.set('cursor', cursor);
    return call(() => apiRequest('GET', `/kudos/feed?${params.toString()}`, pageSchema));
  }

  createKudos(input: NewKudos, idempotencyKey: string) {
    return call(() => apiRequest('POST', '/kudos', postSchema, input, { idempotencyKey }));
  }

  async setReaction(postId: string, kind: ReactionKind, on: boolean) {
    const path = `/kudos/${encodeURIComponent(postId)}/reactions/${kind}`;
    await call(() => apiRequest(on ? 'PUT' : 'DELETE', path, empty));
  }

  addComment(postId: string, text: string) {
    const path = `/kudos/${encodeURIComponent(postId)}/comments`;
    return call(() => apiRequest('POST', path, commentSchema, { text }));
  }

  giftCoins(postId: string, amount: number, idempotencyKey: string) {
    const path = `/kudos/${encodeURIComponent(postId)}/gifts`;
    return call(() => apiRequest('POST', path, postSchema, { amount }, { idempotencyKey }));
  }
}
