import { requireOptionalNativeModule } from 'expo';
import { usesLocalApi } from '../remoteConfig';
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
const localApi = usesLocalApi;

/** Online unless the OS says there is no connection or the internet is unreachable. */
const isOnline = (s: NetworkState) => s.isConnected !== false && s.isInternetReachable !== false;

/** What the OS reports. */
let osOnline = true;
/**
 * Whether the API last answered. The OS can say "connected" while nothing gets through (captive
 * Wi-Fi, server down), and some builds have no network module at all, so a failed request also
 * counts as offline until any request succeeds again.
 */
let reachable = true;
let online = true;
let started = false;
const listeners = new Set<() => void>();

function update() {
  const next = osOnline && reachable;
  if (next === online) return;
  online = next;
  listeners.forEach((l) => l());
}

function set(next: boolean) {
  // Coming back on the OS side is worth a fresh try against the API.
  if (next && !osOnline) reachable = true;
  osOnline = next;
  update();
}

/** Called by the API client after every request: true when the server answered at all. */
function markReachable(next: boolean) {
  if (next === reachable) return;
  reachable = next;
  update();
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
export const connectivity = {
  isOnline: () => online,
  /** The OS view only; the API client still tries when the server was merely unreachable. */
  osOnline: () => osOnline,
  markReachable,
  subscribe,
};
