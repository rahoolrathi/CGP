import { radius, spacing } from '@cgb/ui-tokens';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Easing,
  I18nManager,
  StyleSheet,
  View,
  type DimensionValue,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { useReduceMotion } from '../useReduceMotion';

/** Width of the light band that sweeps across each placeholder. */
const BAND = 160;
const SWEEP_MS = 1300;

const SweepContext = createContext<Animated.Value | null>(null);

/**
 * Wraps a loading layout. Every `Bone` inside shares one sweep, so the shimmer moves across
 * the whole screen in step. Read by screen readers as a single "Loading" element.
 */
export function Skeleton({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const [sweep] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      sweep.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: SWEEP_MS,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [sweep, reduceMotion]);

  return (
    <SweepContext.Provider value={reduceMotion ? null : sweep}>
      <View
        style={style}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t('common.loading')}
        accessibilityState={{ busy: true }}
      >
        {children}
      </View>
    </SweepContext.Provider>
  );
}

/** One grey placeholder shape with the shared shimmer passing over it. */
export function Bone({
  w = '100%',
  h,
  r = 8,
  circle,
  style,
  onDark,
}: {
  w?: DimensionValue;
  h: number;
  r?: number;
  /** Round placeholder of diameter `h` (avatars, medals). */
  circle?: boolean;
  style?: StyleProp<ViewStyle>;
  /** On a maroon hero, use a translucent white base instead of the surface grey. */
  onDark?: boolean;
}) {
  const { colors, scheme } = useTheme();
  const sweep = useContext(SweepContext);
  const [width, setWidth] = useState(0);
  const dark = scheme === 'dark' || onDark;
  const base = onDark ? 'rgba(255,255,255,0.16)' : colors.surfaceMuted;
  const light = dark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.75)';
  const dir = I18nManager.isRTL ? -1 : 1;

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View
      onLayout={onLayout}
      style={[
        styles.bone,
        {
          width: circle ? h : w,
          height: h,
          borderRadius: circle ? h / 2 : r,
          backgroundColor: base,
        },
        style,
      ]}
    >
      {sweep && width > 0 ? (
        <Animated.View
          style={[
            styles.band,
            {
              transform: [
                {
                  translateX: sweep.interpolate({
                    inputRange: [0, 1],
                    // The bone lays out LTR, so the band runs start-to-end in either direction.
                    outputRange: dir === 1 ? [-BAND, width] : [width, -BAND],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={BAND} height="100%">
            <Defs>
              <LinearGradient id="sk" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={light} stopOpacity={0} />
                <Stop offset="0.5" stopColor={light} stopOpacity={1} />
                <Stop offset="1" stopColor={light} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width={BAND} height="100%" fill="url(#sk)" />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Card frame matching the app's surface cards, for holding bones. */
export function BoneCard({
  children,
  style,
  padded = true,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        padded && styles.padded,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Avatar plus two text lines, the shape of most list rows. */
export function BoneRow({ avatar = 44, trailing }: { avatar?: number; trailing?: number }) {
  return (
    <View style={styles.row}>
      <Bone h={avatar} circle />
      <View style={styles.lines}>
        <Bone w="62%" h={13} />
        <Bone w="38%" h={11} />
      </View>
      {trailing ? <Bone w={trailing} h={18} r={9} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bone: { overflow: 'hidden', direction: 'ltr' },
  band: { position: 'absolute', top: 0, bottom: 0, left: 0, width: BAND },
  card: {
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
    overflow: 'hidden',
  },
  padded: { padding: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lines: { flex: 1, gap: 8 },
});
