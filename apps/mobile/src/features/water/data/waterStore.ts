import { useSyncExternalStore } from 'react';
import { newIdempotencyKey } from '../../../shared/idempotency';
import {
  totalMl,
  waterRepository,
  type WaterEntry,
  type WaterOverview,
  type WaterSettings,
} from './index';
import { offlineCache } from '../../../shared/offlineCache';
import { lastQatarDays } from '../../activity/qatarDay';
import { onUserChange } from '../../../shared/userScope';
import { connectivity } from '../../../shared/network/connectivity';

export interface WaterState {
  data: WaterOverview | null;
  status: 'loading' | 'ready' | 'error';
}

const initialState: WaterState = { data: null, status: 'loading' };
let state: WaterState = initialState;
const listeners = new Set<() => void>();

/** Yesterday's saved log would show the wrong totals for today: only today's is reused. */
function freshFor<T extends { date: string }>(cached: T | null): T | null {
  return cached && cached.date === lastQatarDays(1)[0]?.date ? cached : null;
}

function set(patch: Partial<WaterState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

// Signed out or someone else signed in: forget this person's data.
onUserChange(() => {
  set(initialState);
});

/** Glasses added with no network, sent in order once the phone is back online. */
interface QueuedDrink {
  tempId: string;
  ml: number;
  key: string;
}
const queued = () => offlineCache.read<QueuedDrink[]>('waterQueue') ?? [];
let flushing = false;

async function flushQueue(): Promise<void> {
  if (flushing || !connectivity.isOnline()) return;
  const list = queued();
  if (list.length === 0) return;
  flushing = true;
  try {
    for (const drink of list) {
      await waterRepository.add(drink.ml, drink.key);
      offlineCache.write(
        'waterQueue',
        queued().filter((d) => d.tempId !== drink.tempId),
      );
    }
  } catch {
    // Still offline or refused: the rest stay queued for the next try.
    flushing = false;
    return;
  }
  flushing = false;
  await waterActions.load(true);
}

connectivity.subscribe(() => {
  if (connectivity.isOnline()) void flushQueue();
});

/** Keeps today's bar in the week chart in step with the entries. */
function withEntries(data: WaterOverview, entries: WaterEntry[]): WaterOverview {
  const ml = totalMl(entries);
  return {
    ...data,
    entries,
    week: data.week.map((d) => (d.date === data.date ? { ...d, ml } : d)),
  };
}

export const waterActions = {
  async load(force = false) {
    if (!force && state.status === 'ready') return;
    // No network on a cold start: show what was last seen instead of a skeleton.
    if (!state.data) {
      const cached = freshFor(offlineCache.read<NonNullable<WaterState['data']>>('water'));
      set(cached ? { data: cached } : { status: 'loading' });
    }
    try {
      if (queued().length > 0) void flushQueue();
      const fresh = await waterRepository.overview();
      offlineCache.write('water', fresh);
      set({ data: fresh, status: 'ready' });
    } catch {
      set({ status: state.data ? 'ready' : 'error' });
    }
  },

  /** Shows the drink at once; rolls back if the server refuses. */
  async add(ml: number): Promise<WaterEntry | null> {
    const data = state.data;
    if (!data) return null;
    const temp: WaterEntry = { id: `local-${Date.now()}`, ml, at: new Date().toISOString() };
    set({ data: withEntries(data, [...data.entries, temp]) });
    try {
      const saved = await waterRepository.add(ml, newIdempotencyKey());
      const now = state.data;
      if (now)
        set({
          data: withEntries(
            now,
            now.entries.map((e) => (e.id === temp.id ? saved : e)),
          ),
        });
      return saved;
    } catch {
      // No network: keep the glass on screen and send it when the phone is back online.
      if (!connectivity.isOnline()) {
        offlineCache.write('waterQueue', [
          ...queued(),
          { tempId: temp.id, ml, key: newIdempotencyKey() },
        ]);
        const now = state.data;
        if (now) offlineCache.write('water', now);
        return temp;
      }
      const now = state.data;
      if (now)
        set({
          data: withEntries(
            now,
            now.entries.filter((e) => e.id !== temp.id),
          ),
        });
      return null;
    }
  },

  async remove(entryId: string): Promise<boolean> {
    const data = state.data;
    const entry = data?.entries.find((e) => e.id === entryId);
    if (!data || !entry) return false;
    set({
      data: withEntries(
        data,
        data.entries.filter((e) => e.id !== entryId),
      ),
    });
    try {
      await waterRepository.remove(entryId);
      return true;
    } catch {
      const now = state.data;
      if (now)
        set({
          data: withEntries(
            now,
            [...now.entries, entry].sort((a, b) => a.at.localeCompare(b.at)),
          ),
        });
      return false;
    }
  },

  /** Changes an amount at once; rolls back if the server refuses. */
  async edit(entryId: string, ml: number): Promise<boolean> {
    const data = state.data;
    const before = data?.entries.find((e) => e.id === entryId);
    if (!data || !before) return false;
    const put = (next: WaterEntry) => {
      const now = state.data;
      if (now)
        set({
          data: withEntries(
            now,
            now.entries.map((e) => (e.id === entryId ? next : e)),
          ),
        });
    };
    put({ ...before, ml });
    try {
      put(await waterRepository.edit(entryId, ml));
      return true;
    } catch {
      put(before);
      return false;
    }
  },

  async saveSettings(patch: Partial<WaterSettings>): Promise<boolean> {
    const data = state.data;
    if (!data) return false;
    const before = data.settings;
    const apply = (settings: WaterSettings) => {
      const now = state.data;
      if (now)
        set({
          data: {
            ...now,
            settings,
            week: now.week.map((d) =>
              d.date === now.date ? { ...d, goalMl: settings.goalMl } : d,
            ),
          },
        });
    };
    apply({ ...before, ...patch });
    try {
      apply(await waterRepository.saveSettings(patch));
      return true;
    } catch {
      apply(before);
      return false;
    }
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useWaterState(): WaterState {
  return useSyncExternalStore(subscribe, () => state);
}
