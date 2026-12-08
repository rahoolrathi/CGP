import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';
import { useReduceMotion } from '../../../shared/useReduceMotion';

/** Fades and lifts its content in once, on mount. Static with reduce motion. */
export function FadeUp({
  delay = 0,
  style,
  children,
}: {
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduceMotion = useReduceMotion();
  const [shown] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) return;
    const animation = Animated.timing(shown, {
      toValue: 1,
      duration: 550,
      delay,
      easing: Easing.bezier(0.2, 0.7, 0.2, 1),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [delay, reduceMotion, shown]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: shown,
          transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** A week bar that grows up from the baseline, staggered by `index`. */
export function GrowBar({ index, style }: { index: number; style: StyleProp<ViewStyle> }) {
  const reduceMotion = useReduceMotion();
  const [grow] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) return;
    const animation = Animated.timing(grow, {
      toValue: 1,
      duration: 700,
      delay: 250 + index * 60,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [index, reduceMotion, grow]);

  return (
    <Animated.View style={[style, { transformOrigin: 'bottom', transform: [{ scaleY: grow }] }]} />
  );
}
