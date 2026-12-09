import { useSyncExternalStore } from 'react';
import { HttpAnnouncementsRepository } from './HttpAnnouncementsRepository';
import type { Announcement } from './model';
import { onUserChange } from '../../../shared/userScope';

const repository = new HttpAnnouncementsRepository();

export interface AnnouncementsState {
  items: Announcement[];
  status: 'idle' | 'loading' | 'ready' | 'error';
}

const initialState: AnnouncementsState = { items: [], status: 'idle' };
let state: AnnouncementsState = initialState;
const listeners = new Set<() => void>();

function set(patch: Partial<AnnouncementsState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

// Signed out or someone else signed in: forget this person's data.
onUserChange(() => {
  set(initialState);
});

function patchItem(id: string, change: Partial<Announcement>) {
  set({ items: state.items.map((a) => (a.id === id ? { ...a, ...change } : a)) });
}

/** Changes show at once and are rolled back if the server refuses. */
export const announcementsActions = {
  async load() {
    if (state.status === 'idle') set({ status: 'loading' });
    try {
      set({ items: await repository.list(), status: 'ready' });
    } catch {
      set({ status: state.items.length ? 'ready' : 'error' });
    }
  },

  /** Live update from the server: reloads once Home has loaded them. */
  async live() {
    if (state.status !== 'idle') await announcementsActions.load();
  },

  async markRead(id: string) {
    const before = state.items.find((a) => a.id === id);
    if (!before) {
      // Opened from Notifications before Home loaded it: still count the read. Ended ones answer 404.
      await repository.markRead(id).catch(() => undefined);
      return;
    }
    if (before.read) return;
    patchItem(id, { read: true });
    try {
      await repository.markRead(id);
    } catch {
      patchItem(id, { read: before.read });
    }
  },

  async dismiss(id: string) {
    const before = state.items.find((a) => a.id === id);
    if (!before) return;
    patchItem(id, { dismissed: true, read: true });
    try {
      await repository.dismiss(id);
    } catch {
      patchItem(id, { dismissed: before.dismissed, read: before.read });
    }
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAnnouncements(): AnnouncementsState {
  return useSyncExternalStore(subscribe, () => state);
}

export function findAnnouncement(id: string): Announcement | undefined {
  return state.items.find((a) => a.id === id);
}
