/**
 * Kudos domain types shared by the screens and every data source (fake today, HTTP later).
 * They mirror the planned `/api/v1/kudos` contract, so swapping the source needs no UI change.
 */

/** One emoji on a post or comment: how many people used it and whether I did. */
export interface ReactionSummary {
  emoji: string;
  count: number;
  mine: boolean;
}

/** Where a reaction goes: the post itself, or one of its comments. */
export interface ReactionTarget {
  postId: string;
  commentId?: string;
}

/** A person who reacted, with every emoji they used on that post. */
export interface Reactor {
  colleague: Colleague;
  emojis: string[];
}

export const kudosValues = [
  'teamwork',
  'aboveAndBeyond',
  'helpingHand',
  'leadership',
  'customerFirst',
] as const;
export type KudosValue = (typeof kudosValues)[number];

export const stickerIds = ['shukran', 'mabrook', 'yalla', 'bravo'] as const;
export type StickerId = (typeof stickerIds)[number];

export const feedFilters = ['all', 'department', 'forMe'] as const;
export type FeedFilter = (typeof feedFilters)[number];

export interface Department {
  id: string;
  name: string;
}

export interface Colleague {
  id: string;
  fullName: string;
  departmentId: string;
  departmentName: string;
}

export interface KudosComment {
  id: string;
  author: Colleague;
  text: string;
  /** ISO 8601, UTC. */
  createdAt: string;
  reactions: ReactionSummary[];
}

/** Coins one recipient got on a post, from the kudos and from later gifts. */
export interface CoinShare {
  colleagueId: string;
  fromKudos: number;
  fromGifts: number;
}

/** One entry in a post's coin ledger. `recipientIds: null` means shared by everyone recognised. */
export interface CoinEvent {
  id: string;
  giver: Colleague;
  kind: 'kudos' | 'gift';
  coins: number;
  recipientIds: string[] | null;
  createdAt: string;
}

export interface KudosPost {
  id: string;
  author: Colleague;
  recipients: Colleague[];
  value: KudosValue;
  message: string;
  sticker: StickerId | null;
  /** Total coins on the post: what the author attached plus later gifts. */
  coins: number;
  /** How the author divided the kudos coins between recipients. */
  split: 'equal' | 'custom';
  /** Coins per recipient, worked out by the server. */
  coinShares: CoinShare[];
  /** Who gave coins and to whom, newest last. */
  coinEvents: CoinEvent[];
  createdAt: string;
  /** In the order people first used them. */
  reactions: ReactionSummary[];
  comments: KudosComment[];
}

export interface Wallet {
  balance: number;
  dailyGiftCap: number;
  givenToday: number;
}

export interface CoinAllocation {
  colleagueId: string;
  coins: number;
}

export interface NewKudos {
  recipientIds: string[];
  value: KudosValue;
  message: string;
  sticker: StickerId | null;
  /** One entry per recipient. The server re-checks the daily cap. */
  allocations: CoinAllocation[];
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface Directory {
  departments: Department[];
  colleagues: Colleague[];
}

/** Business rules the server enforces; the app mirrors them for instant feedback. */
export const kudosRules = {
  maxRecipients: 10,
  maxMessageLength: 280,
  maxCommentLength: 500,
  /** Different emojis one person can leave on a single post or comment. */
  maxReactionsPerPerson: 20,
} as const;

export type KudosErrorCode =
  'dailyCapReached' | 'selfGift' | 'tooManyRecipients' | 'invalidInput' | 'network';

export class KudosError extends Error {
  constructor(readonly code: KudosErrorCode) {
    super(code);
    this.name = 'KudosError';
  }
}
