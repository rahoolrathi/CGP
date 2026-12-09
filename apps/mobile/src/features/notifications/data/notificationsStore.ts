import { useSyncExternalStore } from 'react';
import {
  notificationsRepository,
  type AppNotification,
  type NotificationFilter,
  type NotificationPrefs,
} from './index';
import { onUserChange } from '../../../shared/userScope';
import { preferences } from '../../../shared/storage';

export interface NotificationsState {
  items: AppNotification[];
  status: 'loading' | 'ready' | 'error';
  filter: NotificationFilter;
  prefs: NotificationPrefs | null;
}

const initialState: NotificationsState = {
  items: [],
  status: 'loading',
  filter: 'all',
  prefs: null,
};
let state: NotificationsState = initialState;
const listeners = new Set<() => void>();

/** How long Undo stays available after a remove. */
export const UNDO_MS = 4000;
const pending = new Map<string, ReturnType<typeof setTimeout>>();
let lastRemoved: AppNotification | null = null;

function set(patch: Partial<NotificationsState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

// Signed out or someone else signed in: forget this person's data.
onUserChange(() => {
  pending.forEach((timer) => clearTimeout(timer));
  pending.clear();
  lastRemoved = null;
  set(initialState);
});

/** Every change shows at once and is rolled back if the server refuses. */
export const notificationsActions = {
  async load(force = false) {
    if (!force && state.status === 'ready') return;
    if (!state.items.length) set({ status: 'loading' });
    try {
      set({ items: await notificationsRepository.list(), status: 'ready' });
    } catch {
      set({ status: state.items.length ? 'ready' : 'error' });
    }
  },

  setFilter(filter: NotificationFilter) {
    set({ filter });
  },

  async markRead(ids?: string[]) {
    const before = state.items;
    const targets = ids ?? before.filter((n) => !n.read).map((n) => n.id);
    if (!targets.length) return;
    set({ items: before.map((n) => (targets.includes(n.id) ? { ...n, read: true } : n)) });
    try {
      await notificationsRepository.markRead(ids);
    } catch {
      set({ items: before });
    }
  },

  /**
   * Hides the item at once and deletes it on the server only after the Undo window,
   * so Undo is a real undo. Reappears if the delete fails.
   */
  remove(notificationId: string) {
    const removed = state.items.find((n) => n.id === notificationId);
    if (!removed) return;
    set({ items: state.items.filter((n) => n.id !== notificationId) });
    pending.set(
      notificationId,
      setTimeout(() => {
        pending.delete(notificationId);
        notificationsRepository.remove(notificationId).catch(() => {
          set({ items: insertByTime(state.items, removed) });
        });
      }, UNDO_MS),
    );
    lastRemoved = removed;
  },

  /** Brings back the item removed last, if its delete has not been sent yet. */
  undoRemove() {
    const item = lastRemoved;
    if (!item) return;
    const timer = pending.get(item.id);
    if (!timer) return;
    clearTimeout(timer);
    pending.delete(item.id);
    lastRemoved = null;
    set({ items: insertByTime(state.items, item) });
  },

  async loadPrefs() {
    try {
      set({ prefs: await notificationsRepository.prefs() });
    } catch {
      // The sheet shows a retry when prefs stay empty.
    }
  },

  async setPref(patch: Partial<NotificationPrefs>): Promise<boolean> {
    const before = state.prefs;
    if (!before) return false;
    set({ prefs: { ...before, ...patch } });
    try {
      set({ prefs: await notificationsRepository.savePrefs(patch) });
      return true;
    } catch {
      set({ prefs: before });
      return false;
    }
  },
};

function insertByTime(items: AppNotification[], item: AppNotification) {
  return [...items, item].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useNotificationsState(): NotificationsState {
  return useSyncExternalStore(subscribe, () => state);
}

/** Unread count for the bell in the app header. */
/**
 * The bell's badge counts notifications that arrived since the list was last opened (like iOS):
 * opening Notifications clears it, while the list keeps each unread item highlighted.
 */
let seenAt = preferences.get('notificationsSeenAt') ?? '';

export function markNotificationsSeen() {
  const newest = state.items[0]?.createdAt ?? new Date().toISOString();
  const next = newest > seenAt ? newest : seenAt;
  if (next === seenAt) return;
  seenAt = next;
  preferences.set('notificationsSeenAt', seenAt);
  set({});
}

onUserChange(() => {
  seenAt = '';
  preferences.remove('notificationsSeenAt');
});

export function useUnreadCount(): number {
  return useSyncExternalStore(
    subscribe,
    () => state.items.filter((n) => !n.read && n.createdAt > seenAt).length,
  );
}
