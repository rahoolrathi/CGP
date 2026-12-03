import { Redirect, useLocalSearchParams } from 'expo-router';
import { ChallengeDetailScreen } from '../../features/challenges/ChallengeDetailScreen';

/** One challenge, opened from a card on the Challenges tab. */
export default function ChallengeDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Ids come from the list or a deep link: anything odd goes back to the tab.
  if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id)) return <Redirect href="/challenges" />;
  return <ChallengeDetailScreen challengeId={id} />;
}
