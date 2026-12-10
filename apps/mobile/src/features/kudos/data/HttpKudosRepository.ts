import { z } from 'zod';
import { ApiError, apiRequest } from '../../../shared/api';
import type { KudosRepository } from './KudosRepository';
import {
  feedFilters,
  KudosError,
  kudosValues,
  stickerIds,
  type FeedFilter,
  type KudosErrorCode,
  type NewKudos,
  type ReactionTarget,
} from './model';

/**
 * Posts written before the server stripped HTML may still hold tags like <b> or <script>:
 * show them as plain text (tags removed, common entities decoded), never as markup.
 */
const plainText = z.string().transform((value) =>
  value
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim(),
);

/*
 * Planned API contract (all under /api/v1, JSON, RFC 7807 errors with a `code`):
 *   GET    /kudos/wallet                         -> Wallet
 *   GET    /kudos/directory                      -> Directory
 *   GET    /kudos/feed?filter=all&cursor=...     -> Page<KudosPost>
 *   POST   /kudos                (Idempotency-Key) NewKudos -> KudosPost
 *   GET    /kudos/{id}                           -> KudosPost
 *   PUT    /kudos/{id}/reactions/{emoji}         -> 204   (emoji URL-encoded)
 *   DELETE /kudos/{id}/reactions/{emoji}         -> 204
 *   PUT    /kudos/{id}/comments/{cid}/reactions/{emoji}    -> 204
 *   DELETE /kudos/{id}/comments/{cid}/reactions/{emoji}    -> 204
 *   GET    /kudos/{id}/reactors?emoji=&cursor=   -> Page<Reactor>
 *   POST   /kudos/{id}/comments                  { text } -> KudosComment
 *   POST   /kudos/{id}/gifts     (Idempotency-Key) { amount, recipientIds|null } -> KudosPost
 * Responses are validated with Zod, so a contract drift fails loudly instead of rendering junk.
 */

const colleagueSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  departmentId: z.string(),
  departmentName: z.string(),
});

const reactionSchema = z.object({
  emoji: z.string().min(1).max(16),
  count: z.number().int().positive(),
  mine: z.boolean(),
});

const commentSchema = z.object({
  id: z.string(),
  author: colleagueSchema,
  text: plainText,
  createdAt: z.string(),
  reactions: z.array(reactionSchema),
});

const coinShareSchema = z.object({
  colleagueId: z.string(),
  fromKudos: z.number().int().nonnegative(),
  fromGifts: z.number().int().nonnegative(),
});

const coinEventSchema = z.object({
  id: z.string(),
  giver: colleagueSchema,
  kind: z.enum(['kudos', 'gift']),
  coins: z.number().int().nonnegative(),
  recipientIds: z.array(z.string()).nullable(),
  createdAt: z.string(),
});

const postSchema = z.object({
  id: z.string(),
  author: colleagueSchema,
  recipients: z.array(colleagueSchema),
  value: z.enum(kudosValues),
  message: plainText,
  sticker: z.enum(stickerIds).nullable(),
  coins: z.number().int().nonnegative(),
  split: z.enum(['equal', 'custom']),
  coinShares: z.array(coinShareSchema),
  coinEvents: z.array(coinEventSchema),
  createdAt: z.string(),
  reactions: z.array(reactionSchema),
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
const reactorPageSchema = z.object({
  items: z.array(z.object({ colleague: colleagueSchema, emojis: z.array(z.string()) })),
  nextCursor: z.string().nullable(),
});
const id = (value: string) => encodeURIComponent(value);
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

  getPost(postId: string) {
    return call(() => apiRequest('GET', `/kudos/${id(postId)}`, postSchema));
  }

  async setReaction(target: ReactionTarget, emoji: string, on: boolean) {
    const base = target.commentId
      ? `/kudos/${id(target.postId)}/comments/${id(target.commentId)}`
      : `/kudos/${id(target.postId)}`;
    await call(() => apiRequest(on ? 'PUT' : 'DELETE', `${base}/reactions/${id(emoji)}`, empty));
  }

  listReactors(postId: string, emoji: string | null, cursor?: string | null) {
    const params = new URLSearchParams();
    if (emoji) params.set('emoji', emoji);
    if (cursor) params.set('cursor', cursor);
    const query = params.toString();
    const path = `/kudos/${id(postId)}/reactors${query ? `?${query}` : ''}`;
    return call(() => apiRequest('GET', path, reactorPageSchema));
  }

  addComment(postId: string, text: string) {
    const path = `/kudos/${id(postId)}/comments`;
    return call(() => apiRequest('POST', path, commentSchema, { text }));
  }

  giftCoins(postId: string, amount: number, recipientIds: string[] | null, idempotencyKey: string) {
    const path = `/kudos/${id(postId)}/gifts`;
    const body = { amount, recipientIds };
    return call(() => apiRequest('POST', path, postSchema, body, { idempotencyKey }));
  }
}
