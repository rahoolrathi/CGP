import { useCallback, useEffect, useRef, useState } from 'react';
import { challengesRepository, type Participant } from './index';

const PAGE = 30;
const DEBOUNCE_MS = 250;

interface ParticipantsState {
  people: Participant[];
  total: number | null;
  status: 'loading' | 'ready' | 'error';
  loadingMore: boolean;
  hasMore: boolean;
}

/**
 * Who joined a challenge, searched on the server as the employee types (debounced),
 * a page at a time. A slow answer for an old search never overwrites a newer one.
 */
export function useParticipants(challengeId: string, query: string, enabled: boolean) {
  const [state, setState] = useState<ParticipantsState>({
    people: [],
    total: null,
    status: 'loading',
    loadingMore: false,
    hasMore: false,
  });
  const cursor = useRef<string | null>(null);
  const request = useRef(0);

  const load = useCallback(
    async (reset: boolean) => {
      const id = ++request.current;
      if (reset) {
        cursor.current = null;
        setState((s) => ({ ...s, status: 'loading' }));
      } else {
        setState((s) => ({ ...s, loadingMore: true }));
      }
      try {
        const page = await challengesRepository.participants(challengeId, {
          query,
          cursor: reset ? null : cursor.current,
          limit: PAGE,
        });
        if (id !== request.current) return;
        cursor.current = page.nextCursor;
        setState((s) => ({
          people: reset ? page.people : [...s.people, ...page.people],
          total: page.total,
          status: 'ready',
          loadingMore: false,
          hasMore: page.nextCursor !== null,
        }));
      } catch {
        if (id !== request.current) return;
        setState((s) => ({ ...s, status: reset ? 'error' : s.status, loadingMore: false }));
      }
    },
    [challengeId, query],
  );

  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => void load(true), query ? DEBOUNCE_MS : 0);
    return () => clearTimeout(timer);
  }, [enabled, load, query]);

  const loadMore = useCallback(() => {
    if (state.hasMore && state.status === 'ready' && !state.loadingMore) void load(false);
  }, [load, state.hasMore, state.loadingMore, state.status]);

  return { ...state, loadMore, retry: () => void load(true) };
}
