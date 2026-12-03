import { useSyncExternalStore } from 'react';
import { newIdempotencyKey } from '../../../shared/idempotency';
import { badgesRepository, type Badge, type BadgeCategory } from './index';

export const badgeFilters = ['all', 'steps', 'streaks', 'challenges', 'kudos'] as const;
export type BadgeFilter = 'all' | BadgeCategory;

export interface BadgesState {
  badges: Badge[];
  status: 'loading' | 'ready' | 'error';
  filter: BadgeFilter;
}

let state: BadgesState = { badges: [], status: 'loading', filter: 'all' };
const listeners = new Set<() => void>();

function set(patch: Partial<BadgesState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function put(badge: Badge) {
  set({ badges: state.badges.map((b) => (b.id === badge.id ? badge : b)) });
}

export const badgesActions = {
  async load(force = false) {
    if (!force && state.status === 'ready') return;
    if (!state.badges.length) set({ status: 'loading' });
    try {
      const { badges } = await badgesRepository.list();
      set({ badges, status: 'ready' });
    } catch {
      set({ status: state.badges.length ? 'ready' : 'error' });
    }
  },

  setFilter(filter: BadgeFilter) {
    set({ filter });
  },

  /** Shows the badge as earned at once; the server is told in the background. */
  async markSeen(badgeId: string) {
    const badge = state.badges.find((b) => b.id === badgeId);
    if (!badge || badge.status !== 'new') return;
    put({ ...badge, status: 'earned' });
    try {
      put(await badgesRepository.markSeen(badgeId));
    } catch {
      // Still new on the server: it reveals again next time, which is harmless.
    }
  },

  /** Returns true when the badge was posted to the Kudos wall. */
  async share(badgeId: string): Promise<boolean> {
    try {
      await badgesRepository.share(badgeId, newIdempotencyKey());
      return true;
    } catch {
      return false;
    }
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useBadgesState(): BadgesState {
  return useSyncExternalStore(subscribe, () => state);
}
