import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { newIdempotencyKey } from '../../../shared/idempotency';
import { queryClient } from '../../../shared/query/queryClient';
import { badgesRepository, type Badge, type BadgeCategory } from './index';

export const badgeFilters = ['all', 'steps', 'streaks', 'challenges', 'kudos'] as const;
export type BadgeFilter = 'all' | BadgeCategory;

export interface BadgesState {
  badges: Badge[];
  status: 'loading' | 'ready' | 'error';
  filter: BadgeFilter;
}

/** Badges live in the shared TanStack Query cache; the filter is local UI state. */
const badgesKey = ['badges'] as const;
const fetchBadges = async () => (await badgesRepository.list()).badges;

let filter: BadgeFilter = 'all';
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const cached = () => queryClient.getQueryData<Badge[]>(badgesKey) ?? [];

function put(badge: Badge) {
  queryClient.setQueryData<Badge[]>(badgesKey, (list) =>
    (list ?? []).map((b) => (b.id === badge.id ? badge : b)),
  );
}

export const badgesActions = {
  /** Fetches badges (or refreshes them in the background when `force` or stale). */
  async load(force = false) {
    if (force) await queryClient.invalidateQueries({ queryKey: badgesKey });
    else await queryClient.prefetchQuery({ queryKey: badgesKey, queryFn: fetchBadges });
  },

  setFilter(next: BadgeFilter) {
    filter = next;
    listeners.forEach((listener) => listener());
  },

  /** Shows the badge as earned at once; the server is told in the background. */
  async markSeen(badgeId: string) {
    const badge = cached().find((b) => b.id === badgeId);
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

  /** A new badge was earned elsewhere (e.g. a live event): refetch in the background. */
  refresh: () => queryClient.invalidateQueries({ queryKey: badgesKey }),
};

export function useBadgesState(): BadgesState {
  const query = useQuery({ queryKey: badgesKey, queryFn: fetchBadges });
  const current = useSyncExternalStore(subscribe, () => filter);
  const badges = query.data ?? [];
  // Keep showing saved badges when a refresh fails; only an empty cache is an error.
  const status = query.data ? 'ready' : query.isError ? 'error' : 'loading';
  return { badges, status, filter: current };
}
