import { emojiEntry } from './emoji';
import type { KudosRepository } from './KudosRepository';
import { applyGift, shareEach } from './logic';
import {
  KudosError,
  kudosRules,
  type Colleague,
  type CoinEvent,
  type Department,
  type Directory,
  type FeedFilter,
  type KudosComment,
  type KudosPost,
  type NewKudos,
  type Page,
  type ReactionSummary,
  type ReactionTarget,
  type Reactor,
  type Wallet,
} from './model';
import { fakeLedger } from '../../../shared/coins/fakeLedger';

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

/** A post as stored here: reactions live in a separate map so who-reacted can be listed. */
type StoredPost = Omit<KudosPost, 'reactions' | 'comments'> & {
  comments: Omit<KudosComment, 'reactions'>[];
};

/** emoji -> ids of the people who used it, in the order they reacted. */
type ReactionMap = Map<string, string[]>;

type Seed = [emoji: string, count: number, mine?: boolean];

const REACTOR_PAGE = 30;

/**
 * In-memory stand-in for the Kudos API, seeded with realistic data.
 * It applies the same rules the server will (daily gift cap, no self-gifts, recipient limit,
 * even gift splits), so the screens behave the same when the real backend is plugged in.
 */
export class FakeKudosRepository implements KudosRepository {
  private readonly me: Colleague;
  private readonly directory: Colleague[];
  private posts: StoredPost[];
  private readonly reactions = new Map<string, ReactionMap>();
  private wallet: Wallet = { balance: 240, dailyGiftCap: 50, givenToday: 10 };
  private readonly seenKeys = new Map<string, KudosPost>();
  private nextId = 1;

  constructor(me: Colleague) {
    this.me = me;
    this.directory = [me, ...people];
    const find = (id: string) => this.directory.find((p) => p.id === id) ?? me;
    const team = [
      'c-fatima',
      'c-omar',
      'c-mariam',
      'c-khalid',
      'c-sara',
      'c-yousef',
      'c-noora',
      'c-rania',
      'c-ali',
      'c-dana',
    ];

    this.posts = [
      {
        id: 'k-4',
        author: find('c-hamad'),
        recipients: team.map(find),
        value: 'teamwork',
        message:
          'Huge thanks to the Ramadan step challenge crew. You planned every walk, kept the leaderboard honest and got 300 people moving after iftar. Special mention to the Operations volunteers who set up water stations on every route.',
        sticker: 'mabrook',
        split: 'equal',
        coins: 0,
        coinShares: team.map((id) => ({ colleagueId: id, fromKudos: 0, fromGifts: 0 })),
        coinEvents: [],
        createdAt: ago(45),
        comments: [
          {
            id: 'm-4',
            author: find('c-rania'),
            text: 'Best challenge we have run so far!',
            createdAt: ago(30),
          },
          {
            id: 'm-5',
            author: find('c-jassim'),
            text: '@Hamad when is the next one?',
            createdAt: ago(18),
          },
        ],
      },
      {
        id: 'k-3',
        author: find('c-khalid'),
        recipients: [find('c-mariam')],
        value: 'helpingHand',
        message:
          'Mariam stayed late to walk the new joiners through the onboarding portal. Every one of them was set up by Monday morning.',
        sticker: 'shukran',
        split: 'equal',
        coins: 0,
        coinShares: [{ colleagueId: 'c-mariam', fromKudos: 0, fromGifts: 0 }],
        coinEvents: [],
        createdAt: ago(12),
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
        recipients: [me, find('c-khalid'), find('c-noora')],
        value: 'aboveAndBeyond',
        message: `${me.fullName.split(' ')[0]} hit 15,000 steps three days in a row and brought half of Finance on the lunch walk with @Khalid and @Noora. Inspiring!`,
        sticker: 'yalla',
        split: 'custom',
        coins: 0,
        coinShares: [me.id, 'c-khalid', 'c-noora'].map((id) => ({
          colleagueId: id,
          fromKudos: 0,
          fromGifts: 0,
        })),
        coinEvents: [],
        createdAt: ago(65),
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
        recipients: [find('c-yousef')],
        value: 'teamwork',
        message:
          'Thank you for closing the quarter reconciliation with us. Calm, quick and always helpful.',
        sticker: null,
        split: 'equal',
        coins: 0,
        coinShares: [{ colleagueId: 'c-yousef', fromKudos: 0, fromGifts: 0 }],
        coinEvents: [],
        createdAt: ago(60 * 26),
        comments: [],
      },
    ];

    // Coins: what each author attached, then later gifts (some to everyone, some to chosen people).
    this.seedKudosCoins('k-4', Object.fromEntries(team.map((id) => [id, 6])), 45);
    this.seedGift('k-4', 'c-jassim', 20, ['c-fatima', 'c-rania'], 40);
    this.seedGift('k-4', me.id, 10, null, 25);
    this.seedKudosCoins('k-3', { 'c-mariam': 10 }, 12);
    this.seedGift('k-3', 'c-sara', 5, null, 9);
    this.seedGift('k-3', 'c-omar', 5, null, 6);
    this.seedKudosCoins('k-2', { [me.id]: 10, 'c-khalid': 3, 'c-noora': 2 }, 65);
    this.seedGift('k-2', 'c-fatima', 6, null, 50);

    this.seedReactions('k-4', [
      ['👏', 11, true],
      ['❤️', 8],
      ['🔥', 6],
      ['🇶🇦', 5, true],
      ['🎉', 4],
      ['💯', 3],
      ['🐪', 2],
    ]);
    this.seedReactions('k-4/m-4', [
      ['💯', 6],
      ['👏', 3, true],
    ]);
    this.seedReactions('k-4/m-5', [
      ['👀', 4],
      ['😂', 2],
    ]);
    this.seedReactions('k-3', [
      ['❤️', 9, true],
      ['👏', 12],
      ['🙏', 6],
    ]);
    this.seedReactions('k-2', [
      ['🔥', 11],
      ['👏', 12],
      ['💪', 8],
      ['🚀', 4],
    ]);
    this.seedReactions('k-2/m-3', [
      ['🔥', 5],
      ['😂', 3],
      ['🏃', 2, true],
    ]);
    this.seedReactions('k-1', [
      ['👏', 7, true],
      ['🙏', 2],
    ]);
  }

  async getWallet(): Promise<Wallet> {
    await wait();
    return clone({ ...this.wallet, balance: fakeLedger.balance() });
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
    const items = visible.slice(start, start + PAGE_SIZE).map((post) => this.view(post));
    const next = start + PAGE_SIZE < visible.length ? String(start + PAGE_SIZE) : null;
    return { items, nextCursor: next };
  }

  async getPost(postId: string): Promise<KudosPost> {
    await wait();
    return this.view(this.find(postId));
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

    const coinsFor = (id: string) =>
      Math.max(0, input.allocations.find((a) => a.colleagueId === id)?.coins ?? 0);
    const amounts = recipients.map((r) => coinsFor(r.id));
    const coins = amounts.reduce((sum, value) => sum + value, 0);
    this.spend(coins);

    const now = new Date().toISOString();
    const post: StoredPost = {
      id: `k-new-${this.nextId++}`,
      author: this.me,
      recipients,
      value: input.value,
      message: input.message.trim(),
      sticker: input.sticker,
      split: amounts.every((value) => value === amounts[0]) ? 'equal' : 'custom',
      coins,
      coinShares: recipients.map((r) => ({
        colleagueId: r.id,
        fromKudos: coinsFor(r.id),
        fromGifts: 0,
      })),
      coinEvents:
        coins > 0
          ? [
              {
                id: `e-${this.nextId++}`,
                giver: this.me,
                kind: 'kudos',
                coins,
                recipientIds: null,
                createdAt: now,
              },
            ]
          : [],
      createdAt: now,
      comments: [],
    };
    this.posts = [post, ...this.posts];
    const view = this.view(post);
    this.seenKeys.set(idempotencyKey, view);
    return clone(view);
  }

  async setReaction(target: ReactionTarget, emoji: string, on: boolean): Promise<void> {
    await wait();
    const post = this.find(target.postId);
    if (target.commentId && !post.comments.some((c) => c.id === target.commentId)) {
      throw new KudosError('invalidInput');
    }
    if (!emojiEntry(emoji)) throw new KudosError('invalidInput');
    const map = this.reactionsOf(keyOf(target));
    const ids = map.get(emoji) ?? [];
    const has = ids.includes(this.me.id);
    if (on === has) return;
    if (on) {
      const used = [...map.values()].filter((list) => list.includes(this.me.id)).length;
      if (used >= kudosRules.maxReactionsPerPerson) throw new KudosError('invalidInput');
      map.set(emoji, [...ids, this.me.id]);
    } else {
      const rest = ids.filter((id) => id !== this.me.id);
      if (rest.length) map.set(emoji, rest);
      else map.delete(emoji);
    }
  }

  async listReactors(
    postId: string,
    emoji: string | null,
    cursor?: string | null,
  ): Promise<Page<Reactor>> {
    await wait();
    this.find(postId);
    const byPerson = new Map<string, string[]>();
    for (const [used, ids] of this.reactionsOf(postId)) {
      if (emoji && used !== emoji) continue;
      for (const id of ids) byPerson.set(id, [...(byPerson.get(id) ?? []), used]);
    }
    const all = [...byPerson.entries()]
      .sort(([a], [b]) => (a === this.me.id ? -1 : b === this.me.id ? 1 : 0))
      .map(([id, emojis]) => ({ colleague: this.person(id), emojis }));
    const start = cursor ? Number(cursor) : 0;
    const next = start + REACTOR_PAGE < all.length ? String(start + REACTOR_PAGE) : null;
    return { items: clone(all.slice(start, start + REACTOR_PAGE)), nextCursor: next };
  }

  async addComment(postId: string, text: string): Promise<KudosComment> {
    await wait();
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > kudosRules.maxCommentLength) {
      throw new KudosError('invalidInput');
    }
    const comment = {
      id: `m-new-${this.nextId++}`,
      author: this.me,
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    this.update(postId, (post) => ({ ...post, comments: [...post.comments, comment] }));
    return clone({ ...comment, reactions: [] });
  }

  async giftCoins(
    postId: string,
    amount: number,
    recipientIds: string[] | null,
    idempotencyKey: string,
  ): Promise<KudosPost> {
    await wait();
    const repeat = this.seenKeys.get(idempotencyKey);
    if (repeat) return clone(repeat);

    const post = this.find(postId);
    if (!Number.isInteger(amount) || amount <= 0) throw new KudosError('invalidInput');
    if (post.recipients.some((r) => r.id === this.me.id)) throw new KudosError('selfGift');
    const allIds = post.recipients.map((r) => r.id);
    const targets = recipientIds ? [...new Set(recipientIds)] : allIds;
    if (targets.length === 0 || targets.some((id) => !allIds.includes(id))) {
      throw new KudosError('invalidInput');
    }
    const moved = shareEach(amount, targets.length) * targets.length;
    if (moved === 0) throw new KudosError('invalidInput');
    this.spend(moved);

    const updated = this.update(postId, (p) =>
      this.giftOn(p, this.me, moved, recipientIds ? targets : null, new Date().toISOString()),
    );
    const view = this.view(updated);
    this.seenKeys.set(idempotencyKey, view);
    return clone(view);
  }

  // --- helpers -------------------------------------------------------------------------

  private view(post: StoredPost): KudosPost {
    return clone({
      ...post,
      reactions: this.summary(post.id),
      comments: post.comments.map((c) => ({ ...c, reactions: this.summary(`${post.id}/${c.id}`) })),
    });
  }

  private summary(key: string): ReactionSummary[] {
    return [...this.reactionsOf(key).entries()].map(([emoji, ids]) => ({
      emoji,
      count: ids.length,
      mine: ids.includes(this.me.id),
    }));
  }

  private reactionsOf(key: string): ReactionMap {
    let map = this.reactions.get(key);
    if (!map) {
      map = new Map();
      this.reactions.set(key, map);
    }
    return map;
  }

  private seedReactions(key: string, seeds: Seed[]) {
    const others = people.filter((p) => p.id !== this.me.id).map((p) => p.id);
    const map = this.reactionsOf(key);
    seeds.forEach(([emoji, count, mine], index) => {
      const ids = mine ? [this.me.id] : [];
      for (let i = 0; ids.length < count && i < others.length; i += 1) {
        const id = others[(i * 5 + index * 3) % others.length];
        if (id && !ids.includes(id)) ids.push(id);
      }
      map.set(emoji, ids);
    });
  }

  private seedKudosCoins(postId: string, amounts: Record<string, number>, minutesAgo: number) {
    this.update(postId, (post) => {
      const coins = Object.values(amounts).reduce((sum, value) => sum + value, 0);
      const event: CoinEvent = {
        id: `e-${this.nextId++}`,
        giver: post.author,
        kind: 'kudos',
        coins,
        recipientIds: null,
        createdAt: ago(minutesAgo),
      };
      return {
        ...post,
        coins: post.coins + coins,
        coinShares: post.coinShares.map((s) => ({ ...s, fromKudos: amounts[s.colleagueId] ?? 0 })),
        coinEvents: [...post.coinEvents, event],
      };
    });
  }

  private seedGift(
    postId: string,
    giverId: string,
    amount: number,
    to: string[] | null,
    minutesAgo: number,
  ) {
    this.update(postId, (post) =>
      this.giftOn(post, this.person(giverId), amount, to, ago(minutesAgo)),
    );
  }

  private giftOn(
    post: StoredPost,
    giver: Colleague,
    amount: number,
    to: string[] | null,
    at: string,
  ) {
    return applyGift(post, giver, amount, to, { id: `e-${this.nextId++}`, createdAt: at });
  }

  private person(id: string): Colleague {
    return this.directory.find((p) => p.id === id) ?? this.me;
  }

  private find(postId: string): StoredPost {
    const post = this.posts.find((p) => p.id === postId);
    if (!post) throw new KudosError('invalidInput');
    return post;
  }

  private spend(coins: number) {
    if (coins === 0) return;
    if (this.wallet.givenToday + coins > this.wallet.dailyGiftCap) {
      throw new KudosError('dailyCapReached');
    }
    this.wallet = { ...this.wallet, givenToday: this.wallet.givenToday + coins };
  }

  private update(postId: string, change: (post: StoredPost) => StoredPost): StoredPost {
    let result: StoredPost | undefined;
    this.posts = this.posts.map((post) => {
      if (post.id !== postId) return post;
      result = change(post);
      return result;
    });
    if (!result) throw new KudosError('invalidInput');
    return result;
  }
}

function keyOf(target: ReactionTarget): string {
  return target.commentId ? `${target.postId}/${target.commentId}` : target.postId;
}
