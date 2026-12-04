import { Redirect } from 'expo-router';
import { useSession } from '../features/auth/data/session';
import { SignInScreen } from '../features/auth/SignInScreen';

/**
 * Release builds open on the first signed-out screen, which is sign-in, so a
 * fresh install is sent through the intro from here.
 */
export default function SignInRoute() {
  const { onboarded } = useSession();
  if (!onboarded) return <Redirect href="/onboarding" />;
  return <SignInScreen />;
}
