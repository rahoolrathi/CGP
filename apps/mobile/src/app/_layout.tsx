import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '../shared/i18n';
import { useSession } from '../features/auth/data/session';
import { ThemeProvider, useTheme } from '../shared/theme/ThemeProvider';
import { OfflineBanner } from '../shared/ui/OfflineBanner';

function ThemedStack() {
  const { scheme, colors } = useTheme();
  const { employee, onboarded } = useSession();
  const signedIn = employee !== null;

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="profile/edit" />
          <Stack.Screen name="water" />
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
      <OfflineBanner />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedStack />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
