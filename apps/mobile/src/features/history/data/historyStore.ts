import { useSyncExternalStore } from 'react';
import { newIdempotencyKey } from '../../../shared/idempotency';
import { daysInMonth, firstOfMonth, fromUtc, toUtc, type MonthRef } from '../../../shared/dates';
import {
  HistoryError,
  historyRepository,
  type HistoryDay,
  type HistoryErrorCode,
  type HistorySummary,
} from './index';
import { publishCoinBalance } from '../../../shared/coins/coinBalance';
import { offlineCache } from '../../../shared/offlineCache';
import { onUserChange } from '../../../shared/userScope';

export interface HistoryState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  refreshing: boolean;
  summary: HistorySummary | null;
  /** Loaded days by date. A loaded day with no entry means "no data". */
  days: ReadonlyMap<string, HistoryDay>;
  /** Months already fetched, as `yyyy-MM`. */
  loadedMonths: ReadonlySet<string>;
  /** Milestone being collected, so the button cannot be pressed twice. */
  collecting: number | null;
}

const initialState: HistoryState = {
  status: 'idle',
  refreshing: false,
  summary: null,
  days: new Map(),
  loadedMonths: new Set(),
  collecting: null,
};
let state: HistoryState = initialState;

const listeners = new Set<() => void>();
const pendingMonths = new Map<string, Promise<void>>();
/** One key per milestone, kept until it succeeds, so a retry never pays twice. */
const collectKeys = new Map<number, string>();

function set(patch: Partial<HistoryState>) {
  publishCoinBalance(patch.summary?.coinBalance);
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

// Signed out or someone else signed in: forget this person's data.
onUserChange(() => {
  pendingMonths.clear();
  collectKeys.clear();
  set(initialState);
});

const monthKey = ({ year, month }: MonthRef) => `${year}-${String(month + 1).padStart(2, '0')}`;

function codeOf(error: unknown): HistoryErrorCode {
  return error instanceof HistoryError ? error.code : 'unknown';
}

async function fetchMonth(ref: MonthRef, force = false): Promise<void> {
  const key = monthKey(ref);
  if (!force && state.loadedMonths.has(key)) return;
  const pending = pendingMonths.get(key);
  if (pending) return pending;
  const from = firstOfMonth(ref);
  const to = fromUtc(toUtc(from) + (daysInMonth(ref) - 1) * 86_400_000);
  const request = historyRepository
    .listDays(from, to)
    .then((list) => {
      const days = new Map(state.days);
      for (const day of list) days.set(day.date, day);
      set({ days, loadedMonths: new Set(state.loadedMonths).add(key) });
      // Keep the latest 45 days for the offline view.
      offlineCache.write(
        'historyDays',
        [...days.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 45),
      );
    })
    .finally(() => pendingMonths.delete(key));
  pendingMonths.set(key, request);
  return request;
}

export const historyActions = {
  /** Loads the summary and the current month. Safe to call again; it reloads. */
  async load(): Promise<void> {
    if (state.status === 'loading') return;
    // No network on a cold start: streak, coins and recent days come from the last visit.
    if (!state.summary) {
      const cached = offlineCache.read<HistorySummary>('historySummary');
      const days = offlineCache.read<HistoryDay[]>('historyDays');
      if (cached)
        set({
          summary: cached,
          days: new Map((days ?? []).map((d) => [d.date, d])),
        });
    }
    set({ status: state.summary ? state.status : 'loading' });
    try {
      const summary = await historyRepository.getSummary();
      offlineCache.write('historySummary', summary);
      set({ summary });
      const [year, month] = summary.today.split('-').map(Number);
      await fetchMonth({ year: year ?? 1970, month: (month ?? 1) - 1 }, true);
      set({ status: 'ready' });
    } catch {
      set({ status: state.summary ? 'ready' : 'error' });
    }
  },

  async refresh(): Promise<void> {
    set({ refreshing: true, loadedMonths: new Set() });
    await historyActions.load();
    set({ refreshing: false });
  },

  /** Makes sure the given months are loaded. Errors are ignored: those days show as empty. */
  async ensureMonths(refs: MonthRef[]): Promise<void> {
    await Promise.all(refs.map((ref) => fetchMonth(ref).catch(() => undefined)));
  },

  /** Collects a reached streak milestone. Returns `null` when it worked. */
  async collect(days: number): Promise<HistoryErrorCode | null> {
    if (state.collecting !== null || !state.summary) return null;
    const key = collectKeys.get(days) ?? newIdempotencyKey();
    collectKeys.set(days, key);
    set({ collecting: days });
    try {
      const result = await historyRepository.collectStreakReward(days, key);
      collectKeys.delete(days);
      set({
        collecting: null,
        summary: { ...state.summary, coinBalance: result.coinBalance, streak: result.streak },
      });
      return null;
    } catch (error) {
      set({ collecting: null });
      return codeOf(error);
    }
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useHistoryState(): HistoryState {
  return useSyncExternalStore(subscribe, () => state);
}
