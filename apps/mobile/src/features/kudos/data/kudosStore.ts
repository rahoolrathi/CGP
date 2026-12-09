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
  type ReactionTarget,
  type Wallet,
} from './index';
import { toggleReaction } from './logic';
import { publishCoinBalance } from '../../../shared/coins/coinBalance';
import { onUserChange } from '../../../shared/userScope';

export interface KudosState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  refreshing: boolean;
  loadingMore: boolean;
  filter: FeedFilter;
  posts: KudosPost[];
  /** Posts opened directly (e.g. from a link) that are not in the loaded feed. */
  opened: Record<string, KudosPost>;
  nextCursor: string | null;
  wallet: Wallet | null;
  directory: Directory | null;
}

/** Result of an action: `null` when it worked, otherwise an error code for a message. */
export type ActionResult = KudosErrorCode | null;

const initialState: KudosState = {
  status: 'idle',
  refreshing: false,
  loadingMore: false,
  filter: 'all',
  posts: [],
  opened: {},
  nextCursor: null,
  wallet: null,
  directory: null,
};
let state: KudosState = initialState;

const listeners = new Set<() => void>();

function set(patch: Partial<KudosState>) {
  publishCoinBalance(patch.wallet?.balance);
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

// Signed out or someone else signed in: forget this person's data.
onUserChange(() => {
  feedRequest += 1;
  set(initialState);
});

function findPost(postId: string): KudosPost | undefined {
  return state.posts.find((p) => p.id === postId) ?? state.opened[postId];
}

function patchPost(postId: string, change: (post: KudosPost) => KudosPost) {
  const opened = state.opened[postId];
  set({
    posts: state.posts.map((post) => (post.id === postId ? change(post) : post)),
    opened: opened ? { ...state.opened, [postId]: change(opened) } : state.opened,
  });
}

/** Applies one emoji toggle to a post or to one of its comments. */
function applyReaction(post: KudosPost, target: ReactionTarget, emoji: string, on: boolean) {
  if (!target.commentId) return { ...post, reactions: toggleReaction(post.reactions, emoji, on) };
  return {
    ...post,
    comments: post.comments.map((c) =>
      c.id === target.commentId ? { ...c, reactions: toggleReaction(c.reactions, emoji, on) } : c,
    ),
  };
}

function isMine(post: KudosPost, target: ReactionTarget, emoji: string): boolean {
  const list = target.commentId
    ? post.comments.find((c) => c.id === target.commentId)?.reactions
    : post.reactions;
  return list?.some((r) => r.emoji === emoji && r.mine) ?? false;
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

  /** Live update: someone posted. Adds new posts on top without moving what is loaded. */
  async liveCreated() {
    if (state.status !== 'ready') return;
    const request = feedRequest;
    try {
      const page = await kudosRepository.listFeed(state.filter);
      if (request !== feedRequest) return;
      const known = new Set(state.posts.map((p) => p.id));
      const fresh = page.items.filter((p) => !known.has(p.id));
      if (fresh.length) set({ posts: [...fresh, ...state.posts] });
    } catch {
      // Pull-to-refresh still works.
    }
  },

  /** Live update: a post changed (reactions, comments) or an admin took it down. */
  async liveUpdated(postId: string, hidden: boolean) {
    if (!findPost(postId)) return;
    if (hidden) {
      const opened = Object.fromEntries(
        Object.entries(state.opened).filter(([id]) => id !== postId),
      );
      set({ posts: state.posts.filter((p) => p.id !== postId), opened });
      return;
    }
    try {
      const post = await kudosRepository.getPost(postId);
      patchPost(postId, () => post);
    } catch {
      // Taken down or unreachable: leave it until the next refresh.
    }
  },

  /** Loads one post for the details screen when it is not already on the wall. */
  async loadPost(postId: string): Promise<ActionResult> {
    try {
      const post = await kudosRepository.getPost(postId);
      set({ opened: { ...state.opened, [postId]: post } });
      if (!state.directory) set({ directory: await kudosRepository.getDirectory() });
      if (!state.wallet) set({ wallet: await kudosRepository.getWallet() });
      return null;
    } catch (error) {
      return codeOf(error);
    }
  },

  /** Optimistic: the emoji appears or goes at once and rolls back if the server refuses. */
  async toggleReaction(target: ReactionTarget, emoji: string): Promise<ActionResult> {
    const post = findPost(target.postId);
    if (!post) return 'invalidInput';
    const on = !isMine(post, target, emoji);
    patchPost(target.postId, (p) => applyReaction(p, target, emoji, on));
    try {
      await kudosRepository.setReaction(target, emoji, on);
      return null;
    } catch (error) {
      patchPost(target.postId, (p) => applyReaction(p, target, emoji, !on));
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

  /** `recipientIds: null` shares the gift between everyone recognised on the post. */
  async giftCoins(
    postId: string,
    amount: number,
    recipientIds: string[] | null,
    idempotencyKey: string = newIdempotencyKey(),
  ): Promise<ActionResult> {
    try {
      const updated = await kudosRepository.giftCoins(postId, amount, recipientIds, idempotencyKey);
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

/** One post wherever it was loaded from (the wall or opened directly). */
export function useKudosPost(postId: string): KudosPost | undefined {
  return useSyncExternalStore(subscribe, () => findPost(postId));
}
