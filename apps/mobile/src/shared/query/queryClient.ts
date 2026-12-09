import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';
import { connectivity } from '../network/connectivity';

/**
 * One cache for server data across the app. Data stays fresh for 30 seconds and is kept for
 * 24 hours, so reopening a screen shows it at once and refreshes quietly in the background.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 24 * 60 * 60 * 1000,
      retry: (failures) => failures < 2 && connectivity.isOnline(),
      // The app's own network check decides; failed reads keep showing the last data.
      networkMode: 'offlineFirst',
    },
    mutations: { networkMode: 'offlineFirst' },
  },
});

// React Native has no window focus: treat "app came to the foreground" as focus.
focusManager.setEventListener((setFocused) => {
  const sub = AppState.addEventListener('change', (state) => {
    if (Platform.OS !== 'web') setFocused(state === 'active');
  });
  return () => sub.remove();
});

// Pause and resume queries with the app's own connectivity signal (refetches on reconnect).
onlineManager.setEventListener((setOnline) => {
  setOnline(connectivity.isOnline());
  return connectivity.subscribe(() => setOnline(connectivity.isOnline()));
});

/** Drop every cached response, e.g. on sign-out so the next person never sees them. */
export function clearQueryCache() {
  queryClient.clear();
}
