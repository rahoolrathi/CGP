import { useSyncExternalStore } from 'react';
import { newIdempotencyKey } from '../../../shared/idempotency';
import {
  caloriesRepository,
  totalKcal,
  type CalorieEntry,
  type CalorieKind,
  type CalorieOverview,
  type CalorieSettings,
} from './index';
import { offlineCache } from '../../../shared/offlineCache';
import { lastQatarDays } from '../../activity/qatarDay';
import { onUserChange } from '../../../shared/userScope';

export interface CaloriesState {
  data: CalorieOverview | null;
  status: 'loading' | 'ready' | 'error';
}

const initialState: CaloriesState = { data: null, status: 'loading' };
let state: CaloriesState = initialState;
const listeners = new Set<() => void>();

/** Yesterday's saved log would show the wrong totals for today: only today's is reused. */
function freshFor<T extends { date: string }>(cached: T | null): T | null {
  return cached && cached.date === lastQatarDays(1)[0]?.date ? cached : null;
}

function set(patch: Partial<CaloriesState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

// Signed out or someone else signed in: forget this person's data.
onUserChange(() => {
  set(initialState);
});

/** Keeps today's bar in the week chart in step with the entries. */
function withEntries(data: CalorieOverview, entries: CalorieEntry[]): CalorieOverview {
  const kcal = totalKcal(entries);
  return {
    ...data,
    entries,
    week: data.week.map((d) => (d.date === data.date ? { ...d, kcal } : d)),
  };
}

function update(change: (data: CalorieOverview) => CalorieOverview) {
  const now = state.data;
  if (now) set({ data: change(now) });
}

export const caloriesActions = {
  async load(force = false) {
    if (!force && state.status === 'ready') return;
    // No network on a cold start: show what was last seen instead of a skeleton.
    if (!state.data) {
      const cached = freshFor(offlineCache.read<NonNullable<CaloriesState['data']>>('calories'));
      set(cached ? { data: cached } : { status: 'loading' });
    }
    try {
      const fresh = await caloriesRepository.overview();
      offlineCache.write('calories', fresh);
      set({ data: fresh, status: 'ready' });
    } catch {
      set({ status: state.data ? 'ready' : 'error' });
    }
  },

  /** Shows the food at once; rolls back if the server refuses. */
  async add(
    kcal: number,
    kind: CalorieKind,
    name: string | null = null,
  ): Promise<CalorieEntry | null> {
    const data = state.data;
    if (!data) return null;
    const localKey = `local-${Date.now()}`;
    const temp: CalorieEntry = {
      id: localKey,
      kcal,
      kind,
      name: name?.trim() || null,
      at: new Date().toISOString(),
      localKey,
    };
    set({ data: withEntries(data, [...data.entries, temp]) });
    try {
      const saved = {
        ...(await caloriesRepository.add(kcal, kind, temp.name, newIdempotencyKey())),
        localKey,
      };
      update((now) =>
        withEntries(
          now,
          now.entries.map((e) => (e.id === temp.id ? saved : e)),
        ),
      );
      return saved;
    } catch {
      update((now) =>
        withEntries(
          now,
          now.entries.filter((e) => e.id !== temp.id),
        ),
      );
      return null;
    }
  },

  /** Changes an entry at once; rolls back if the server refuses. */
  async edit(
    entryId: string,
    kcal: number,
    kind: CalorieKind,
    name: string | null,
  ): Promise<boolean> {
    const before = state.data?.entries.find((e) => e.id === entryId);
    if (!before) return false;
    const put = (next: CalorieEntry) =>
      update((now) =>
        withEntries(
          now,
          now.entries.map((e) => (e.id === entryId ? next : e)),
        ),
      );
    const clean = name?.trim() || null;
    put({ ...before, kcal, kind, name: clean });
    try {
      const saved = await caloriesRepository.edit(entryId, kcal, kind, clean);
      put({ ...saved, ...(before.localKey ? { localKey: before.localKey } : {}) });
      return true;
    } catch {
      put(before);
      return false;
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
      await caloriesRepository.remove(entryId);
      return true;
    } catch {
      update((now) =>
        withEntries(
          now,
          [...now.entries, entry].sort((a, b) => a.at.localeCompare(b.at)),
        ),
      );
      return false;
    }
  },

  async saveSettings(patch: Partial<CalorieSettings>): Promise<boolean> {
    const data = state.data;
    if (!data) return false;
    const before = data.settings;
    const apply = (settings: CalorieSettings) =>
      update((now) => ({
        ...now,
        settings,
        week: now.week.map((d) =>
          d.date === now.date ? { ...d, goalKcal: settings.goalKcal } : d,
        ),
      }));
    apply({ ...before, ...patch });
    try {
      apply(await caloriesRepository.saveSettings(patch));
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

export function useCaloriesState(): CaloriesState {
  return useSyncExternalStore(subscribe, () => state);
}
