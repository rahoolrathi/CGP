import type {
  Directory,
  FeedFilter,
  KudosComment,
  KudosPost,
  NewKudos,
  Page,
  ReactionKind,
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
  createKudos(input: NewKudos, idempotencyKey: string): Promise<KudosPost>;
  setReaction(postId: string, kind: ReactionKind, on: boolean): Promise<void>;
  addComment(postId: string, text: string): Promise<KudosComment>;
  giftCoins(postId: string, amount: number, idempotencyKey: string): Promise<KudosPost>;
}

/** Random key for one user action. Reused if the same action is retried. */
export function newIdempotencyKey(): string {
  const random = () => Math.random().toString(16).slice(2, 10);
  return `${Date.now().toString(16)}-${random()}-${random()}`;
}
