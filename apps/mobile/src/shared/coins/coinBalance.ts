import { useSyncExternalStore } from 'react';
import { onUserChange } from '../userScope';

/**
 * The latest coin balance any screen heard from the server. Each feature store publishes the
 * balance it receives, and every coin pill reads this one value, so collecting streak coins on
 * History or joining a challenge shows the same number everywhere straight away.
 */
let latest: number | null = null;
const listeners = new Set<() => void>();

onUserChange(() => {
  latest = null;
  listeners.forEach((l) => l());
});

export function publishCoinBalance(balance: number | null | undefined) {
  if (balance === null || balance === undefined || balance === latest) return;
  latest = balance;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The shared balance, or `fallback` until any screen has loaded one. */
export function useCoinBalance(fallback: number | null = null): number | null {
  return useSyncExternalStore(subscribe, () => latest) ?? fallback;
}
