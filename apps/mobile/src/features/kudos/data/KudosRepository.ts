import type {
  Directory,
  FeedFilter,
  KudosComment,
  KudosPost,
  NewKudos,
  Page,
  ReactionTarget,
  Reactor,
  Wallet,
} from './model';

/**
 * Everything the Kudos screens need from a data source.
 * `FakeKudosRepository` implements it in memory today; `HttpKudosRepository` will call the API.
 * Calls that move coins take an idempotency key so a retry never gives coins twice.
 */
export interface KudosRepository {
  getWallet(): Promise<Wallet>;
  getDirectory(): Promise<Directory>;
  listFeed(filter: FeedFilter, cursor?: string | null): Promise<Page<KudosPost>>;
  getPost(postId: string): Promise<KudosPost>;
  createKudos(input: NewKudos, idempotencyKey: string): Promise<KudosPost>;
  /** Adds or removes one emoji of mine on a post or a comment. */
  setReaction(target: ReactionTarget, emoji: string, on: boolean): Promise<void>;
  /** People who reacted to a post, optionally only those who used `emoji`. */
  listReactors(
    postId: string,
    emoji: string | null,
    cursor?: string | null,
  ): Promise<Page<Reactor>>;
  addComment(postId: string, text: string): Promise<KudosComment>;
  /**
   * Gives `amount` coins in total, split equally (rounded down) between `recipientIds`,
   * or between everyone recognised when it is null.
   */
  giftCoins(
    postId: string,
    amount: number,
    recipientIds: string[] | null,
    idempotencyKey: string,
  ): Promise<KudosPost>;
}

export { newIdempotencyKey } from '../../../shared/idempotency';
