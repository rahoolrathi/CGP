import { palette } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type ColorValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../useReduceMotion';

/** The two steps of the app mark, drawn in a 40 × 40 box. */
export const STEP_LEFT =
  'M13 26.5c-2.2 0-3.3-1.6-3.3-4 0-3.7 1.7-8.5 4.6-8.5 1.8 0 2.4 1.7 2.4 3.3 0 3.2-1.6 5.6-1.6 7.5 0 1-.9 1.7-2.1 1.7Z';
export const STEP_RIGHT =
  'M26.6 31c-1.2 0-2.1-.7-2.1-1.7 0-1.9-1.6-4.3-1.6-7.5 0-1.6.6-3.3 2.4-3.3 2.9 0 4.6 4.8 4.6 8.5 0 2.4-1.1 4-3.3 4Z';

const STEP_MS = 420;

/**
 * The app's loading indicator: the CGB Steps mark with its two steps walking in turn.
 * `tile` shows the maroon app tile (screens, sheets, lists); `mark` shows only the steps in
 * `color` (inside buttons and on coloured backgrounds). Holds still under reduce-motion.
 */
export function BrandLoader({
  size = 44,
  variant = 'tile',
  color,
  label = true,
  style,
}: {
  size?: number;
  variant?: 'tile' | 'mark';
  color?: ColorValue;
  /** Announce "Loading" to screen readers. Off when a parent already says it is busy. */
  label?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const [walk] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      walk.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(walk, {
        toValue: 1,
        duration: STEP_MS * 2,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [walk, reduceMotion]);

  // Each step lifts and brightens for its half of the cycle, then settles.
  const lift = size * 0.07;
  const step = (phase: 0 | 1) => {
    const range = phase === 0 ? [0, 0.25, 0.5, 1] : [0, 0.5, 0.75, 1];
    const up = phase === 0 ? [0, 1, 0, 0] : [0, 0, 1, 0];
    return {
      opacity: reduceMotion
        ? 1
        : walk.interpolate({ inputRange: range, outputRange: up.map((v) => 0.45 + v * 0.55) }),
      transform: [
        {
          translateY: reduceMotion
            ? 0
            : walk.interpolate({ inputRange: range, outputRange: up.map((v) => -v * lift) }),
        },
      ],
    };
  };

  const tile = variant === 'tile';
  const leftFill = tile ? palette.gold300 : (color ?? palette.maroon500);
  const rightFill = tile ? palette.gold500 : (color ?? palette.maroon500);

  return (
    <View
      style={[{ width: size, height: size, alignSelf: 'center' }, style]}
      accessible={label}
      accessibilityRole={label ? 'progressbar' : undefined}
      accessibilityLabel={label ? t('common.loading') : undefined}
      accessibilityState={label ? { busy: true } : undefined}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      {tile ? (
        <Svg width={size} height={size} viewBox="0 0 40 40" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="loaderTile" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={palette.maroon400} />
              <Stop offset="1" stopColor={palette.maroon700} />
            </LinearGradient>
          </Defs>
          <Rect width="40" height="40" rx="12" fill="url(#loaderTile)" />
        </Svg>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, step(0)]}>
        <Svg width={size} height={size} viewBox="0 0 40 40">
          <Path d={STEP_LEFT} fill={leftFill} />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, step(1)]}>
        <Svg width={size} height={size} viewBox="0 0 40 40">
          <Path d={STEP_RIGHT} fill={rightFill} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Centred loader for a screen or sheet area that has nothing to show yet. */
export function LoaderBlock({ size = 48, minHeight = 160 }: { size?: number; minHeight?: number }) {
  return (
    <View style={[styles.block, { minHeight }]}>
      <BrandLoader size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', justifyContent: 'center' },
});
