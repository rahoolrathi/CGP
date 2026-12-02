import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { useReduceMotion } from '../../shared/useReduceMotion';

/** Counts from the previous value up (or down) to `target`. Jumps straight there with reduce motion. */
export function useCountUp(target: number, duration = 900): number {
  const reduceMotion = useReduceMotion();
  const [animated] = useState(() => new Animated.Value(0));
  const [value, setValue] = useState(0);

  useEffect(() => {
    const id = animated.addListener(({ value: next }) => setValue(Math.round(next)));
    return () => animated.removeListener(id);
  }, [animated]);

  useEffect(() => {
    if (reduceMotion) {
      animated.setValue(target);
      return;
    }
    const animation = Animated.timing(animated, {
      toValue: target,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [target, duration, reduceMotion, animated]);

  return value;
}
