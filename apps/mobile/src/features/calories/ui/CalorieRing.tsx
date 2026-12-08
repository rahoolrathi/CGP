import { palette } from '@cgb/ui-tokens';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon } from '../../../shared/ui/Icon';
import { useReduceMotion } from '../../../shared/useReduceMotion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 156;
const STROKE = 16;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = SIZE / 2;

/** Ember ring with a flickering flame in the middle. Turns gold once the goal is reached. */
export function CalorieRing({
  progress,
  reached,
  label,
  children,
}: {
  /** 0..1, values above 1 are drawn as a full ring. */
  progress: number;
  reached: boolean;
  label: string;
  children: ReactNode;
}) {
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const ratio = Math.min(Math.max(progress, 0), 1);
  const [fill] = useState(() => new Animated.Value(0));
  const [flicker] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(ratio);
      return;
    }
    const animation = Animated.timing(fill, {
      toValue: ratio,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [ratio, reduceMotion, fill]);

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.timing(flicker, {
        toValue: 1,
        duration: 2400,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
      flicker.setValue(0);
    };
  }, [reduceMotion, flicker]);

  const [from, to] = reached
    ? [palette.gold700, palette.gold300]
    : [palette.ember600, palette.ember400];
  const track = scheme === 'dark' ? colors.surfaceMuted : palette.ember100;

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
    >
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="calRing" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          stroke={track}
          strokeWidth={STROKE}
          fill="none"
        />
        <AnimatedCircle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          stroke="url(#calRing)"
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={fill.interpolate({
            inputRange: [0, 1],
            outputRange: [CIRCUMFERENCE, 0],
          })}
          transform={`rotate(-90 ${CENTER} ${CENTER})`}
        />
      </Svg>
      <View style={styles.center}>
        <Animated.View
          style={{
            transform: [
              {
                scale: flicker.interpolate({
                  inputRange: [0, 0.3, 0.6, 1],
                  outputRange: [1, 1.07, 0.96, 1],
                }),
              },
              {
                rotate: flicker.interpolate({
                  inputRange: [0, 0.3, 0.6, 1],
                  outputRange: ['0deg', '-4deg', '3deg', '0deg'],
                }),
              },
            ],
          }}
        >
          <Icon name="flame" color={reached ? palette.gold700 : palette.ember500} size={30} />
        </Animated.View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', gap: 2 },
});
