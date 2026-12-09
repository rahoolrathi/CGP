import { useSyncExternalStore } from 'react';
import {
  rankingsRepository,
  type DepartmentDetail,
  type DepartmentRanking,
  type PeopleRanking,
  type RankingPeriod,
  type RankingScope,
} from './index';
import { onUserChange } from '../../../shared/userScope';

export type RankingTab = 'people' | 'departments';
type Status = 'loading' | 'ready' | 'error';

export interface RankingsState {
  tab: RankingTab;
  period: RankingPeriod;
  scope: RankingScope;
  refreshing: boolean;
  /** Loaded rankings by `period|scope`; kept so switching back is instant. */
  people: Record<string, PeopleRanking>;
  departments: Record<string, DepartmentRanking>;
  status: Record<string, Status>;
  /** Department details by `id|period`. */
  details: Record<string, DepartmentDetail>;
}

const initialState: RankingsState = {
  tab: 'people',
  period: 'week',
  scope: 'all',
  refreshing: false,
  people: {},
  departments: {},
  status: {},
  details: {},
};
let state: RankingsState = initialState;

const listeners = new Set<() => void>();

function set(patch: Partial<RankingsState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

// Signed out or someone else signed in: forget this person's data.
onUserChange(() => {
  set(initialState);
});

const peopleKey = (period: RankingPeriod, scope: RankingScope) => `people|${period}|${scope}`;
const departmentsKey = (period: RankingPeriod) => `departments|${period}`;

/** The key of what the screen shows right now. */
export function currentKey(s: RankingsState): string {
  return s.tab === 'people' ? peopleKey(s.period, s.scope) : departmentsKey(s.period);
}

async function loadCurrent(force = false): Promise<void> {
  const { tab, period, scope } = state;
  const key = tab === 'people' ? peopleKey(period, scope) : departmentsKey(period);
  if (!force && (state.status[key] === 'ready' || state.status[key] === 'loading')) return;
  if (state.status[key] !== 'ready') set({ status: { ...state.status, [key]: 'loading' } });
  try {
    if (tab === 'people') {
      const result = await rankingsRepository.listPeople(period, scope);
      set({ people: { ...state.people, [key]: result } });
    } else {
      const result = await rankingsRepository.listDepartments(period);
      set({ departments: { ...state.departments, [key]: result } });
    }
    set({ status: { ...state.status, [key]: 'ready' } });
  } catch {
    const had = tab === 'people' ? state.people[key] : state.departments[key];
    set({ status: { ...state.status, [key]: had ? 'ready' : 'error' } });
  }
}

export const rankingsActions = {
  load: () => loadCurrent(),
  retry: () => loadCurrent(true),

  async refresh(): Promise<void> {
    set({ refreshing: true });
    await loadCurrent(true);
    set({ refreshing: false });
  },

  /** Live update from the server: quietly reloads what the screen shows, once it was opened. */
  async live(): Promise<void> {
    if (state.status[currentKey(state)] === 'ready') await loadCurrent(true);
  },

  setTab(tab: RankingTab) {
    if (tab === state.tab) return;
    set({ tab });
    void loadCurrent();
  },

  setPeriod(period: RankingPeriod) {
    if (period === state.period) return;
    set({ period });
    void loadCurrent();
  },

  setScope(scope: RankingScope) {
    if (scope === state.scope) return;
    set({ scope });
    void loadCurrent();
  },

  /** Loads one department's details for the current period. Returns false if it failed. */
  async loadDepartment(departmentId: string): Promise<boolean> {
    const key = `${departmentId}|${state.period}`;
    if (state.details[key]) return true;
    try {
      const detail = await rankingsRepository.getDepartment(departmentId, state.period);
      set({ details: { ...state.details, [key]: detail } });
      return true;
    } catch {
      return false;
    }
  },
};

export const peopleOf = (s: RankingsState) => s.people[peopleKey(s.period, s.scope)] ?? null;
export const departmentsOf = (s: RankingsState) => s.departments[departmentsKey(s.period)] ?? null;
export const detailOf = (s: RankingsState, id: string | null) =>
  id ? (s.details[`${id}|${s.period}`] ?? null) : null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRankingsState(): RankingsState {
  return useSyncExternalStore(subscribe, () => state);
}
