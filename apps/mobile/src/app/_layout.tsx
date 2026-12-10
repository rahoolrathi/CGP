import { requireOptionalNativeModule } from 'expo';
import * as SystemUI from 'expo-system-ui';
import { palette } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider as NavigationTheme,
  usePathname,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '../shared/i18n';
import { startAppConfig } from '../shared/remoteConfig';

// Where the API lives (and a few links) can change without a new build.
startAppConfig();
import { useSession } from '../features/auth/data/session';
import { LaunchSplash } from '../features/onboarding/LaunchSplash';
import { ThemeProvider, useTheme } from '../shared/theme/ThemeProvider';
import { LanguageSwitchOverlay } from '../shared/ui/LanguageSwitchOverlay';
import { OfflineBanner } from '../shared/ui/OfflineBanner';
import { OfflineSheet } from '../shared/ui/OfflineSheet';
import { PushBridge } from '../shared/push';
import { RealtimeBridge } from '../shared/realtime';
import { ReminderBridge } from '../shared/reminders/ReminderBridge';
import { ScreenTours } from '../features/tour/ScreenTours';
import { TourOverlay } from '../features/tour/TourOverlay';
import { SessionEndedSheet } from '../features/auth/ui/SessionEndedSheet';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../shared/query/queryClient';

// Optional so a dev build made before this module was added keeps running.
const navigationBar = requireOptionalNativeModule<{
  setStyle(style: 'light' | 'dark'): Promise<void>;
}>('ExpoNavigationBar');

function ThemedStack() {
  const { scheme, colors } = useTheme();
  // The launch splash covers the app on start; until it has faded, keep the window brand
  // maroon so nothing paints white between the restart and the splash's first frame.
  const [launched, setLaunched] = useState(false);
  const pathname = usePathname();
  // Paints the window behind the system navigation bar so it matches the app in both themes.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(launched ? colors.background : palette.maroon500);
    // Light buttons on dark, dark on light; Android tints the button-bar backdrop to match.
    const buttons = launched && scheme !== 'dark' ? 'dark' : 'light';
    void navigationBar?.setStyle(buttons).catch(() => undefined);
  }, [colors.background, scheme, launched]);
  const { employee, onboarded } = useSession();
  const signedIn = employee !== null;
  // Navigation's own default is a white card: screens mounting after sign-in (and every
  // tab) would flash white before their content. Give it the app's colours instead.
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.background,
      primary: colors.primary,
      text: colors.textPrimary,
      border: colors.border,
    },
  };

  const lightIcons = scheme === 'dark' || !launched || MAROON_TOP.has(pathname);

  return (
    <>
      {/* One status bar for the whole app, so overlays and screens never fight over it:
          light icons over maroon (splash, sign-in screens, About) and in dark mode. */}
      <StatusBar style={lightIcons ? 'light' : 'dark'} />
      <NavigationTheme value={navTheme}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="setup" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="profile" />
            <Stack.Screen name="profile/edit" />
            <Stack.Screen name="today" />
            <Stack.Screen name="streak" />
            <Stack.Screen name="water" />
            <Stack.Screen name="calories" />
            <Stack.Screen name="badges" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="challenges/[id]" />
            <Stack.Screen name="kudos/[id]" />
            <Stack.Screen name="kudos/new" />
            <Stack.Screen name="notifications" />
            <Stack.Screen name="help" />
            <Stack.Screen name="about" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn && !onboarded}>
            <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
            <Stack.Screen name="sign-up" />
            <Stack.Screen name="forgot-password" />
          </Stack.Protected>
        </Stack>
      </NavigationTheme>
      {/* Covers every cold start and the restart a language switch needs, so the first
          route and its redirects never flash through. */}
      {signedIn && <PushBridge />}
      {signedIn && <RealtimeBridge />}
      {signedIn && <ReminderBridge />}
      {signedIn && <ScreenTours />}
      {signedIn && <TourOverlay />}
      <OfflineBanner />
      <OfflineSheet />
      <SessionEndedSheet />
      <LaunchSplash onFinish={() => setLaunched(true)} />
      <LanguageSwitchOverlay />
    </>
  );
}

/** Screens whose top edge is maroon, so the status bar needs light icons. */
const MAROON_TOP = new Set(['/sign-in', '/about']);

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ThemedStack />
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
