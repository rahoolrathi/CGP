import { useSyncExternalStore } from 'react';

let visible = false;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (next === visible) return;
  visible = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The "No internet" sheet that opens when the person taps something while offline. */
export const offlineNotice = {
  show: () => set(true),
  hide: () => set(false),
};

export function useOfflineNotice(): boolean {
  return useSyncExternalStore(subscribe, () => visible);
}
