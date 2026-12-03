import { palette } from '@cgb/ui-tokens';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../useReduceMotion';

const DEFAULT_COLORS = [palette.gold300, palette.gold500, palette.neutral0, palette.maroon300];

interface ConfettiProps {
  /** Change it to fire another burst. 0 shows nothing. */
  burst: number;
  /** Where the burst starts, in points from the top-left of the parent. */
  originX: number;
  originY: number;
  colors?: readonly string[];
  count?: number;
}

/** One-shot burst of paper pieces. Draws nothing when reduce motion is on. */
export function Confetti({
  burst,
  originX,
  originY,
  colors = DEFAULT_COLORS,
  count = 26,
}: ConfettiProps) {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(0));
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const distance = 100 + ((i * 37) % 90);
        return {
          dx: Math.cos(angle) * distance,
          dy: Math.sin(angle) * distance + 60,
          spin: `${(i * 67) % 540}deg`,
          color: colors[i % colors.length] ?? palette.gold300,
          wide: i % 3 === 0,
        };
      }),
    [colors, count],
  );

  useEffect(() => {
    if (!burst || reduceMotion) return;
    t.setValue(0);
    Animated.timing(t, {
      toValue: 1,
      duration: 1400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [burst, reduceMotion, t]);

  if (!burst || reduceMotion) return null;

  const opacity = t.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={[
            styles.piece,
            {
              left: originX,
              top: originY,
              width: p.wide ? 10 : 7,
              backgroundColor: p.color,
              opacity,
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.spin] }) },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', height: 12, borderRadius: 2 },
});
