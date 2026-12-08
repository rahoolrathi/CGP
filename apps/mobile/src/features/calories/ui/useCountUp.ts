import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { useReduceMotion } from '../../../shared/useReduceMotion';

/** Rolls a number towards `target` with an ease-out. Shows `target` at once with reduce motion. */
export function useCountUp(target: number, duration = 900): number {
  const reduceMotion = useReduceMotion();
  const [value] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const id = value.addListener(({ value: v }) => setShown(Math.round(v)));
    const animation = Animated.timing(value, {
      toValue: target,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => {
      animation.stop();
      value.removeListener(id);
    };
  }, [target, duration, reduceMotion, value]);

  return reduceMotion ? target : shown;
}
