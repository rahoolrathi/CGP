import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { BrandSplash } from './BrandSplash';

const LAUNCH_MS = 1500;

/**
 * Brand splash over the app on every cold start (and after the reload a language switch
 * needs), then a short fade into the screen underneath.
 */
export function LaunchSplash({ onFinish }: { onFinish?: () => void }) {
  const reduceMotion = useReduceMotion();
  const [shown, setShown] = useState(true);
  const [fade] = useState(() => new Animated.Value(1));

  if (!shown) return null;

  const done = () => {
    Animated.timing(fade, {
      toValue: 0,
      duration: reduceMotion ? 0 : 320,
      useNativeDriver: true,
    }).start(() => {
      setShown(false);
      onFinish?.();
    });
  };

  return (
    <Animated.View style={[styles.cover, { opacity: fade }]}>
      <StatusBar style="light" />
      <BrandSplash onDone={done} duration={LAUNCH_MS} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 3000 },
});
