import type { KudosRepository } from './KudosRepository';
import {
  KudosError,
  kudosRules,
  type Colleague,
  type Department,
  type Directory,
  type FeedFilter,
  type KudosComment,
  type KudosPost,
  type NewKudos,
  type Page,
  type ReactionKind,
  type Wallet,
} from './model';

const PAGE_SIZE = 10;
const LATENCY_MS = 350;

const departments: Department[] = [
  { id: 'fin', name: 'Finance' },
  { id: 'ops', name: 'Operations' },
  { id: 'it', name: 'IT' },
  { id: 'hr', name: 'HR' },
  { id: 'mkt', name: 'Marketing' },
];

function colleague(id: string, fullName: string, departmentId: string): Colleague {
  const department = departments.find((d) => d.id === departmentId);
  return { id, fullName, departmentId, departmentName: department?.name ?? '' };
}

const people: Colleague[] = [
  colleague('c-fatima', 'Fatima Al-Kuwari', 'ops'),
  colleague('c-omar', 'Omar Haddad', 'it'),
  colleague('c-mariam', 'Mariam Al-Sulaiti', 'hr'),
  colleague('c-khalid', 'Khalid Al-Marri', 'fin'),
  colleague('c-sara', 'Sara Nair', 'mkt'),
  colleague('c-yousef', 'Yousef Al-Emadi', 'fin'),
  colleague('c-noora', 'Noora Al-Mannai', 'fin'),
  colleague('c-hamad', 'Hamad Al-Kaabi', 'ops'),
  colleague('c-rania', 'Rania Saleh', 'it'),
  colleague('c-ali', 'Ali Al-Naimi', 'hr'),
  colleague('c-dana', 'Dana Fakhro', 'mkt'),
  colleague('c-jassim', 'Jassim Al-Obaidli', 'ops'),
];

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * In-memory stand-in for the Kudos API, seeded with realistic data.
 * It applies the same rules the server will (daily gift cap, no self-gifts, recipient limit),
 * so the screens behave the same when the real backend is plugged in.
 */
export class FakeKudosRepository implements KudosRepository {
  private readonly me: Colleague;
  private readonly directory: Colleague[];
  private posts: KudosPost[];
  private wallet: Wallet = { balance: 240, dailyGiftCap: 50, givenToday: 10 };
  private readonly seenKeys = new Map<string, KudosPost>();
  private nextId = 1;

  constructor(me: Colleague) {
    this.me = me;
    this.directory = [me, ...people];
    const find = (id: string) => this.directory.find((p) => p.id === id) ?? me;

    this.posts = [
      {
        id: 'k-3',
        author: find('c-khalid'),
        recipients: [find('c-mariam')],
        value: 'helpingHand',
        message:
          'Mariam stayed late to walk the new joiners through the onboarding portal. Every one of them was set up by Monday morning.',
        sticker: 'shukran',
        coins: 20,
        gifterCount: 3,
        createdAt: ago(12),
        reactions: { clap: 14, love: 9, fire: 3 },
        myReactions: ['love'],
        comments: [
          {
            id: 'm-1',
            author: find('c-sara'),
            text: 'She did the same for our team last month!',
            createdAt: ago(8),
          },
        ],
      },
      {
        id: 'k-2',
        author: find('c-omar'),
        recipients: [me],
        value: 'aboveAndBeyond',
        message: `${me.fullName.split(' ')[0]} hit 15,000 steps three days in a row and brought half of Finance on the lunch walk with @Khalid. Inspiring!`,
        sticker: 'yalla',
        coins: 15,
        gifterCount: 5,
        createdAt: ago(65),
        reactions: { clap: 22, love: 6, fire: 11 },
        myReactions: [],
        comments: [
          {
            id: 'm-2',
            author: find('c-khalid'),
            text: 'Count me in tomorrow.',
            createdAt: ago(40),
          },
          {
            id: 'm-3',
            author: find('c-fatima'),
            text: '@Hamad Operations is coming for that lead!',
            createdAt: ago(22),
          },
        ],
      },
      {
        id: 'k-1',
        author: find('c-fatima'),
        recipients: [find('c-yousef'), find('c-noora'), find('c-khalid')],
        value: 'teamwork',
        message:
          'Thank you for closing the quarter reconciliation with us. Calm, quick and always helpful.',
        sticker: null,
        coins: 30,
        gifterCount: 1,
        createdAt: ago(60 * 26),
        reactions: { clap: 7, love: 2, fire: 0 },
        myReactions: ['clap'],
        comments: [],
      },
    ];
  }

  async getWallet(): Promise<Wallet> {
    await wait();
    return clone(this.wallet);
  }

  async getDirectory(): Promise<Directory> {
    await wait();
    return clone({ departments, colleagues: this.directory });
  }

  async listFeed(filter: FeedFilter, cursor?: string | null): Promise<Page<KudosPost>> {
    await wait();
    const visible = this.posts.filter((post) => {
      if (filter === 'forMe') return post.recipients.some((r) => r.id === this.me.id);
      if (filter === 'department') {
        return [post.author, ...post.recipients].some(
          (p) => p.departmentId === this.me.departmentId,
        );
      }
      return true;
    });
    const start = cursor ? Number(cursor) : 0;
    const items = visible.slice(start, start + PAGE_SIZE);
    const next = start + PAGE_SIZE < visible.length ? String(start + PAGE_SIZE) : null;
    return { items: clone(items), nextCursor: next };
  }

  async createKudos(input: NewKudos, idempotencyKey: string): Promise<KudosPost> {
    await wait();
    const repeat = this.seenKeys.get(idempotencyKey);
    if (repeat) return clone(repeat);

    const recipients = input.recipientIds
      .map((id) => this.directory.find((p) => p.id === id))
      .filter((p): p is Colleague => p !== undefined);
    if (recipients.length === 0 || input.message.trim().length === 0) {
      throw new KudosError('invalidInput');
    }
    if (input.message.length > kudosRules.maxMessageLength) throw new KudosError('invalidInput');
    if (recipients.length > kudosRules.maxRecipients) throw new KudosError('tooManyRecipients');
    if (recipients.some((r) => r.id === this.me.id)) throw new KudosError('selfGift');

    const coins = input.allocations.reduce((sum, a) => sum + Math.max(0, a.coins), 0);
    this.spend(coins);

    const post: KudosPost = {
      id: `k-new-${this.nextId++}`,
      author: this.me,
      recipients,
      value: input.value,
      message: input.message.trim(),
      sticker: input.sticker,
      coins,
      gifterCount: coins > 0 ? 1 : 0,
      createdAt: new Date().toISOString(),
      reactions: { clap: 0, love: 0, fire: 0 },
      myReactions: [],
      comments: [],
    };
    this.posts = [post, ...this.posts];
    this.seenKeys.set(idempotencyKey, post);
    return clone(post);
  }

  async setReaction(postId: string, kind: ReactionKind, on: boolean): Promise<void> {
    await wait();
    this.update(postId, (post) => {
      const has = post.myReactions.includes(kind);
      if (on === has) return post;
      return {
        ...post,
        myReactions: on ? [...post.myReactions, kind] : post.myReactions.filter((k) => k !== kind),
        reactions: { ...post.reactions, [kind]: post.reactions[kind] + (on ? 1 : -1) },
      };
    });
  }

  async addComment(postId: string, text: string): Promise<KudosComment> {
    await wait();
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > kudosRules.maxCommentLength) {
      throw new KudosError('invalidInput');
    }
    const comment: KudosComment = {
      id: `m-new-${this.nextId++}`,
      author: this.me,
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    this.update(postId, (post) => ({ ...post, comments: [...post.comments, comment] }));
    return clone(comment);
  }

  async giftCoins(postId: string, amount: number, idempotencyKey: string): Promise<KudosPost> {
    await wait();
    const repeat = this.seenKeys.get(idempotencyKey);
    if (repeat) return clone(repeat);

    const post = this.posts.find((p) => p.id === postId);
    if (!post || amount <= 0) throw new KudosError('invalidInput');
    if (post.recipients.some((r) => r.id === this.me.id)) throw new KudosError('selfGift');
    this.spend(amount);

    const updated = this.update(postId, (p) => ({
      ...p,
      coins: p.coins + amount,
      gifterCount: p.gifterCount + 1,
    }));
    this.seenKeys.set(idempotencyKey, updated);
    return clone(updated);
  }

  private spend(coins: number) {
    if (coins === 0) return;
    if (this.wallet.givenToday + coins > this.wallet.dailyGiftCap) {
      throw new KudosError('dailyCapReached');
    }
    this.wallet = { ...this.wallet, givenToday: this.wallet.givenToday + coins };
  }

  private update(postId: string, change: (post: KudosPost) => KudosPost): KudosPost {
    let result: KudosPost | undefined;
    this.posts = this.posts.map((post) => {
      if (post.id !== postId) return post;
      result = change(post);
      return result;
    });
    if (!result) throw new KudosError('invalidInput');
    return result;
  }
}
