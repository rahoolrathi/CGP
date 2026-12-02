/**
 * Kudos domain types shared by the screens and every data source (fake today, HTTP later).
 * They mirror the planned `/api/v1/kudos` contract, so swapping the source needs no UI change.
 */

export const reactionKinds = ['clap', 'love', 'fire'] as const;
export type ReactionKind = (typeof reactionKinds)[number];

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
  /** How many people have given coins on this post. */
  gifterCount: number;
  createdAt: string;
  reactions: Record<ReactionKind, number>;
  myReactions: ReactionKind[];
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
} as const;

export type KudosErrorCode =
  'dailyCapReached' | 'selfGift' | 'tooManyRecipients' | 'invalidInput' | 'network';

export class KudosError extends Error {
  constructor(readonly code: KudosErrorCode) {
    super(code);
    this.name = 'KudosError';
  }
}
