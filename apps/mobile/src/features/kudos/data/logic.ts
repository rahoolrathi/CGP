import type { Colleague, CoinEvent, KudosPost, ReactionSummary, ReactionTarget } from './model';

/**
 * Pure rules shared by the fake data source and the optimistic updates in the store.
 * The server applies the same rules; keeping them in one place stops the two drifting apart.
 */

/** Adds or removes my `emoji`. A reaction nobody uses any more disappears. */
export function toggleReaction(
  reactions: ReactionSummary[],
  emoji: string,
  on: boolean,
): ReactionSummary[] {
  const existing = reactions.find((r) => r.emoji === emoji);
  if (!existing) return on ? [...reactions, { emoji, count: 1, mine: true }] : reactions;
  if (existing.mine === on) return reactions;
  return reactions
    .map((r) => (r.emoji === emoji ? { ...r, mine: on, count: r.count + (on ? 1 : -1) } : r))
    .filter((r) => r.count > 0);
}

/** Coins each person gets when `amount` is shared by `people` (rounded down, never negative). */
export function shareEach(amount: number, people: number): number {
  return people > 0 ? Math.max(0, Math.floor(amount / people)) : 0;
}

type CoinFields = Pick<KudosPost, 'recipients' | 'coins' | 'coinShares' | 'coinEvents'>;

/**
 * Applies a gift to a post: `amount` is the total, split equally between `recipientIds`
 * (everyone recognised when null). Only what can be split evenly is moved.
 */
export function applyGift<P extends CoinFields>(
  post: P,
  giver: Colleague,
  amount: number,
  recipientIds: string[] | null,
  event: Pick<CoinEvent, 'id' | 'createdAt'>,
): P {
  const targets = recipientIds ?? post.recipients.map((r) => r.id);
  const each = shareEach(amount, targets.length);
  const moved = each * targets.length;
  return {
    ...post,
    coins: post.coins + moved,
    coinShares: post.coinShares.map((share) =>
      targets.includes(share.colleagueId) ? { ...share, fromGifts: share.fromGifts + each } : share,
    ),
    coinEvents: [...post.coinEvents, { ...event, giver, kind: 'gift', coins: moved, recipientIds }],
  };
}

/** True when every recipient ended up with the same number of coins. */
export function sharesAreEqual(post: Pick<KudosPost, 'coinShares'>): boolean {
  const totals = post.coinShares.map((s) => s.fromKudos + s.fromGifts);
  return totals.every((total) => total === totals[0]);
}

/** Number shortened for chips: 950, 1.2k, 12k. */
export function compactCount(value: number): string {
  if (value >= 10_000) return `${Math.round(value / 1000)}k`;
  if (value >= 1000) return `${Math.round(value / 100) / 10}k`;
  return String(value);
}

/** Emojis I used on a post or one of its comments. */
export function myEmojis(post: KudosPost | undefined, target: ReactionTarget | null): string[] {
  if (!post || !target) return [];
  const list = target.commentId
    ? post.comments.find((c) => c.id === target.commentId)?.reactions
    : post.reactions;
  return (list ?? []).filter((r) => r.mine).map((r) => r.emoji);
}
