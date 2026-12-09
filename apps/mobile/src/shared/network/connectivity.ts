import { requireOptionalNativeModule } from 'expo';
import type { NetworkState } from 'expo-network';
import { useSyncExternalStore } from 'react';

interface NetworkModule {
  getNetworkStateAsync(): Promise<NetworkState>;
  addListener(
    event: 'onNetworkStateChanged',
    listener: (state: NetworkState) => void,
  ): { remove(): void };
}

// Optional so an older dev build without the module keeps working (it just never reports offline).
const native = requireOptionalNativeModule<NetworkModule>('ExpoNetwork');

/**
 * A development API on this machine or the local network (for example localhost over
 * `adb reverse`) works without internet, so the phone's internet state says nothing about it.
 */
const localApi = /^https?:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost',
);

/** Online unless the OS says there is no connection or the internet is unreachable. */
const isOnline = (s: NetworkState) => s.isConnected !== false && s.isInternetReachable !== false;

let online = true;
let started = false;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (next === online) return;
  online = next;
  listeners.forEach((l) => l());
}

function start() {
  if (started || !native || localApi) return;
  started = true;
  void native.getNetworkStateAsync().then(
    (s) => set(isOnline(s)),
    () => undefined,
  );
  native.addListener('onNetworkStateChanged', (s) => set(isOnline(s)));
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True while the device has a working connection. Updates live. */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => online);
}

/** Current connection state, outside React. */
export const connectivity = { isOnline: () => online, subscribe };
