import { palette } from '@cgb/ui-tokens';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { useReduceMotion } from '../../shared/useReduceMotion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface GoalRingProps {
  /** 0..1, values above 1 are drawn as a full ring. */
  progress: number;
  reached: boolean;
  accessibilityLabel: string;
  children: ReactNode;
  size?: number;
  stroke?: number;
}

/** Daily goal ring with a gradient stroke. Turns gold once the goal is reached. */
export function GoalRing({
  progress,
  reached,
  accessibilityLabel,
  children,
  size = 248,
  stroke = 20,
}: GoalRingProps) {
  const RADIUS = (size - stroke) / 2;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
  const CENTER = size / 2;
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const [animated] = useState(() => new Animated.Value(0));
  const ratio = Math.min(Math.max(progress, 0), 1);

  useEffect(() => {
    if (reduceMotion) {
      animated.setValue(ratio);
      return;
    }
    const animation = Animated.timing(animated, {
      toValue: ratio,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [ratio, reduceMotion, animated]);

  const strokeDashoffset = animated.interpolate({
    inputRange: [0, 1],
    outputRange: [CIRCUMFERENCE, 0],
  });

  const [from, to] = reached
    ? [palette.gold700, palette.gold300]
    : [colors.heroStart, colors.primary];
  const track = scheme === 'dark' ? colors.surfaceMuted : colors.primaryMuted;

  return (
    <View
      style={[styles.wrap, { width: size, height: size }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          stroke={track}
          strokeOpacity={scheme === 'dark' ? 0.6 : 0.55}
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          stroke="url(#ring)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={strokeDashoffset}
          transform={`rotate(-90 ${CENTER} ${CENTER})`}
        />
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center' },
});
