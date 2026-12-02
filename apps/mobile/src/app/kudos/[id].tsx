import { Redirect, useLocalSearchParams } from 'expo-router';
import { KudosDetailScreen } from '../../features/kudos/KudosDetailScreen';

/** Kudos details, opened from a card on the wall. */
export default function KudosDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Ids come from the wall or a deep link: anything odd goes back to the wall.
  if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id)) return <Redirect href="/kudos" />;
  return <KudosDetailScreen postId={id} />;
}
