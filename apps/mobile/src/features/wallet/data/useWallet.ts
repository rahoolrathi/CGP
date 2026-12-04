import { useCallback, useEffect, useRef, useState } from 'react';
import { walletRepository, type CoinEntry, type WalletQuery, type WalletSummary } from './index';
import { publishCoinBalance } from '../../../shared/coins/coinBalance';

const PAGE = 30;

interface WalletState {
  summary: WalletSummary | null;
  entries: CoinEntry[];
  status: 'loading' | 'ready' | 'error';
  loadingMore: boolean;
  hasMore: boolean;
}

/**
 * The coin ledger for a range, source and direction, a page at a time. Changing a filter
 * starts again; an answer for an older filter never overwrites a newer one.
 */
export function useWallet({ range, source, flow }: WalletQuery) {
  const [state, setState] = useState<WalletState>({
    summary: null,
    entries: [],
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
        const page = await walletRepository.page(
          { range, source, flow },
          reset ? null : cursor.current,
          PAGE,
        );
        if (id !== request.current) return;
        cursor.current = page.nextCursor;
        publishCoinBalance(page.summary.balance);
        setState((s) => ({
          summary: page.summary,
          entries: reset ? page.entries : [...s.entries, ...page.entries],
          status: 'ready',
          loadingMore: false,
          hasMore: page.nextCursor !== null,
        }));
      } catch {
        if (id !== request.current) return;
        setState((s) => ({ ...s, status: reset ? 'error' : s.status, loadingMore: false }));
      }
    },
    [range, source, flow],
  );

  useEffect(() => {
    const timer = setTimeout(() => void load(true), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const loadMore = useCallback(() => {
    if (state.hasMore && !state.loadingMore && state.status === 'ready') void load(false);
  }, [load, state.hasMore, state.loadingMore, state.status]);

  const retry = useCallback(() => void load(true), [load]);

  return { ...state, loadMore, retry };
}
