import { useSyncExternalStore } from 'react';
import {
  KudosError,
  kudosRepository,
  newIdempotencyKey,
  type Directory,
  type FeedFilter,
  type KudosErrorCode,
  type KudosPost,
  type NewKudos,
  type ReactionKind,
  type Wallet,
} from './index';

export interface KudosState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  refreshing: boolean;
  loadingMore: boolean;
  filter: FeedFilter;
  posts: KudosPost[];
  nextCursor: string | null;
  wallet: Wallet | null;
  directory: Directory | null;
}

/** Result of an action: `null` when it worked, otherwise an error code for a message. */
export type ActionResult = KudosErrorCode | null;

let state: KudosState = {
  status: 'idle',
  refreshing: false,
  loadingMore: false,
  filter: 'all',
  posts: [],
  nextCursor: null,
  wallet: null,
  directory: null,
};

const listeners = new Set<() => void>();

function set(patch: Partial<KudosState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function patchPost(postId: string, change: (post: KudosPost) => KudosPost) {
  set({ posts: state.posts.map((post) => (post.id === postId ? change(post) : post)) });
}

function codeOf(error: unknown): KudosErrorCode {
  return error instanceof KudosError ? error.code : 'network';
}

/** Ignores answers to a feed request that a newer request (other filter, refresh) replaced. */
let feedRequest = 0;

async function loadFeed(mode: 'initial' | 'refresh') {
  const request = ++feedRequest;
  set(mode === 'initial' ? { status: 'loading' } : { refreshing: true });
  try {
    const [page, wallet, directory] = await Promise.all([
      kudosRepository.listFeed(state.filter),
      kudosRepository.getWallet(),
      state.directory ? Promise.resolve(state.directory) : kudosRepository.getDirectory(),
    ]);
    if (request !== feedRequest) return;
    set({
      status: 'ready',
      refreshing: false,
      posts: page.items,
      nextCursor: page.nextCursor,
      wallet,
      directory,
    });
  } catch {
    if (request !== feedRequest) return;
    set({ status: state.posts.length ? 'ready' : 'error', refreshing: false });
  }
}

export const kudosActions = {
  load: () =>
    state.status === 'idle' || state.status === 'error' ? loadFeed('initial') : undefined,
  refresh: () => loadFeed('refresh'),

  setFilter(filter: FeedFilter) {
    if (filter === state.filter) return;
    set({ filter, posts: [], nextCursor: null });
    void loadFeed('initial');
  },

  async loadMore() {
    if (!state.nextCursor || state.loadingMore) return;
    const request = feedRequest;
    set({ loadingMore: true });
    try {
      const page = await kudosRepository.listFeed(state.filter, state.nextCursor);
      if (request !== feedRequest) return;
      set({ posts: [...state.posts, ...page.items], nextCursor: page.nextCursor });
    } finally {
      set({ loadingMore: false });
    }
  },

  /** Optimistic: the count changes at once and rolls back if the server refuses. */
  async toggleReaction(postId: string, kind: ReactionKind): Promise<ActionResult> {
    const post = state.posts.find((p) => p.id === postId);
    if (!post) return 'invalidInput';
    const on = !post.myReactions.includes(kind);
    const apply = (p: KudosPost, add: boolean): KudosPost => ({
      ...p,
      myReactions: add ? [...p.myReactions, kind] : p.myReactions.filter((k) => k !== kind),
      reactions: { ...p.reactions, [kind]: p.reactions[kind] + (add ? 1 : -1) },
    });
    patchPost(postId, (p) => apply(p, on));
    try {
      await kudosRepository.setReaction(postId, kind, on);
      return null;
    } catch (error) {
      patchPost(postId, (p) => apply(p, !on));
      return codeOf(error);
    }
  },

  async addComment(postId: string, text: string): Promise<ActionResult> {
    try {
      const comment = await kudosRepository.addComment(postId, text);
      patchPost(postId, (p) => ({ ...p, comments: [...p.comments, comment] }));
      return null;
    } catch (error) {
      return codeOf(error);
    }
  },

  async giftCoins(postId: string, amount: number): Promise<ActionResult> {
    try {
      const updated = await kudosRepository.giftCoins(postId, amount, newIdempotencyKey());
      patchPost(postId, () => updated);
      set({ wallet: await kudosRepository.getWallet() });
      return null;
    } catch (error) {
      return codeOf(error);
    }
  },

  async createKudos(input: NewKudos, idempotencyKey: string): Promise<ActionResult> {
    try {
      const post = await kudosRepository.createKudos(input, idempotencyKey);
      const showsInFilter = state.filter === 'all';
      set({ posts: showsInFilter ? [post, ...state.posts] : state.posts });
      set({ wallet: await kudosRepository.getWallet() });
      if (!showsInFilter) kudosActions.setFilter('all');
      return null;
    } catch (error) {
      return codeOf(error);
    }
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Kudos data shared by the wall and the compose screen. */
export function useKudosState(): KudosState {
  return useSyncExternalStore(subscribe, () => state);
}
