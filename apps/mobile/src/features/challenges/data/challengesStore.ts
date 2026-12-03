import { useSyncExternalStore } from 'react';
import { newIdempotencyKey } from '../../../shared/idempotency';
import {
  challengesRepository,
  ChallengeError,
  type ChallengeDetail,
  type ChallengeList,
  type ChallengeSummary,
} from './index';

export const challengeFilters = ['all', 'joined', 'open', 'upcoming', 'finished'] as const;
export type ChallengeFilter = (typeof challengeFilters)[number];
type Status = 'loading' | 'ready' | 'error';

export interface ChallengesState {
  filter: ChallengeFilter;
  list: ChallengeList | null;
  status: Status;
  refreshing: boolean;
  details: Record<string, ChallengeDetail>;
  detailStatus: Record<string, Status>;
  /** Challenges with a join, leave or reminder request in flight. */
  pending: Record<string, boolean>;
  /** The challenge joined last, so its card can pop in. */
  freshId: string | null;
  /** Goes up on every join, to replay the celebration. */
  celebration: number;
}

let state: ChallengesState = {
  filter: 'all',
  list: null,
  status: 'loading',
  refreshing: false,
  details: {},
  detailStatus: {},
  pending: {},
  freshId: null,
  celebration: 0,
};

const listeners = new Set<() => void>();

function set(patch: Partial<ChallengesState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

/** Puts a changed challenge into the list and any loaded detail. */
function put(challenge: ChallengeSummary) {
  const list = state.list
    ? {
        ...state.list,
        challenges: state.list.challenges.map((c) => (c.id === challenge.id ? challenge : c)),
      }
    : null;
  const detail = state.details[challenge.id];
  set({
    list,
    details: detail
      ? { ...state.details, [challenge.id]: { ...detail, challenge } }
      : state.details,
  });
}

function setPending(id: string, on: boolean) {
  const pending = Object.fromEntries(
    Object.entries(state.pending).filter(([key]) => key !== id),
  ) as Record<string, boolean>;
  if (on) pending[id] = true;
  set({ pending });
}

async function loadList(force = false): Promise<void> {
  if (!force && (state.status === 'ready' || (state.status === 'loading' && state.list))) return;
  if (!state.list) set({ status: 'loading' });
  try {
    set({ list: await challengesRepository.list(), status: 'ready' });
  } catch {
    set({ status: state.list ? 'ready' : 'error' });
  }
}

async function loadDetail(id: string, force = false): Promise<void> {
  if (!force && state.detailStatus[id] === 'ready') return;
  set({ detailStatus: { ...state.detailStatus, [id]: 'loading' } });
  try {
    const detail = await challengesRepository.getChallenge(id);
    set({
      details: { ...state.details, [id]: detail },
      detailStatus: { ...state.detailStatus, [id]: 'ready' },
    });
  } catch {
    set({ detailStatus: { ...state.detailStatus, [id]: state.details[id] ? 'ready' : 'error' } });
  }
}

/**
 * Joins or leaves with an optimistic flip: the card moves at once and moves back if the
 * server says no. Returns the error code, or null when it worked.
 */
async function changeParticipation(id: string, join: boolean): Promise<string | null> {
  const before = summaryOf(state, id);
  if (!before || state.pending[id] || before.joined === join) return null;
  setPending(id, true);
  put({ ...before, joined: join, participantCount: before.participantCount + (join ? 1 : -1) });
  if (join) set({ freshId: id, celebration: state.celebration + 1 });
  try {
    const key = newIdempotencyKey();
    const after = join
      ? await challengesRepository.join(id, key)
      : await challengesRepository.leave(id, key);
    put(after);
    // Standings and my days change with participation.
    if (state.details[id]) void loadDetail(id, true);
    return null;
  } catch (error) {
    put(before);
    if (join) set({ freshId: null });
    return error instanceof ChallengeError ? error.code : 'unknown';
  } finally {
    setPending(id, false);
  }
}

export const challengesActions = {
  load: () => loadList(),
  retry: () => loadList(true),

  async refresh(): Promise<void> {
    set({ refreshing: true });
    await loadList(true);
    set({ refreshing: false });
  },

  setFilter(filter: ChallengeFilter) {
    if (filter !== state.filter) set({ filter });
  },

  loadDetail: (id: string) => loadDetail(id),
  retryDetail: (id: string) => loadDetail(id, true),

  join: (id: string) => changeParticipation(id, true),
  leave: (id: string) => changeParticipation(id, false),

  /** Flips the start reminder. Returns the new value, or null if it failed. */
  async toggleReminder(id: string): Promise<boolean | null> {
    const before = summaryOf(state, id);
    if (!before || state.pending[id]) return null;
    const on = !before.reminder;
    setPending(id, true);
    put({ ...before, reminder: on });
    try {
      put(await challengesRepository.setReminder(id, on));
      return on;
    } catch {
      put(before);
      return null;
    } finally {
      setPending(id, false);
    }
  },
};

export function summaryOf(s: ChallengesState, id: string): ChallengeSummary | null {
  return s.list?.challenges.find((c) => c.id === id) ?? s.details[id]?.challenge ?? null;
}

/** The list split the way the screen shows it. */
export function groupsOf(s: ChallengesState) {
  const all = s.list?.challenges ?? [];
  const mine = all
    .filter((c) => c.status === 'active' && c.joined)
    .sort((a, b) => (a.id === s.freshId ? -1 : b.id === s.freshId ? 1 : 0));
  return {
    mine,
    open: all.filter((c) => c.status === 'active' && !c.joined),
    upcoming: all.filter((c) => c.status === 'upcoming'),
    finished: all.filter((c) => c.status === 'finished'),
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useChallengesState(): ChallengesState {
  return useSyncExternalStore(subscribe, () => state);
}
