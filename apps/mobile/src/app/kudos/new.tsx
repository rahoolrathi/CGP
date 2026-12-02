import { Stack } from 'expo-router';
import { NewKudosScreen } from '../../features/kudos/NewKudosScreen';

export default function NewKudosRoute() {
  return (
    <>
      {/* The screen draws its own grow-from-button animation over the wall. */}
      <Stack.Screen
        options={{
          presentation: 'transparentModal',
          animation: 'none',
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />
      <NewKudosScreen />
    </>
  );
}
