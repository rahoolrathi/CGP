import { palette, radius, typography } from '@cgb/ui-tokens';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { changeLanguage, currentLanguage } from '../../../shared/i18n';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Glass pill on the maroon header that flips between English and Arabic. */
export function LanguagePill() {
  const { t } = useTranslation();
  const next = currentLanguage() === 'en' ? 'ar' : 'en';
  return (
    <PressableScale
      onPress={() => void changeLanguage(next)}
      accessibilityRole="button"
      accessibilityLabel={t('auth.switchLanguage')}
      style={styles.langPill}
    >
      <Icon name="globe" color={palette.neutral0} size={16} />
      <Text style={styles.langText}>{t(`settings.languages.${next}`)}</Text>
    </PressableScale>
  );
}

/** Round glass button for the maroon header (back, close). */
export function GlassButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.glassButton}
    >
      <Icon name={icon} color={palette.neutral0} size={22} />
    </PressableScale>
  );
}

/** Bobs up and down forever, unless reduce motion is on. */
export function Floating({
  children,
  distance = 7,
  duration = 3200,
  delay = 0,
  style,
}: {
  children: ReactNode;
  distance?: number;
  duration?: number;
  delay?: number;
  style?: object;
}) {
  const reduceMotion = useReduceMotion();
  const [y] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(y, {
          toValue: 1,
          duration: duration / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(y, {
          toValue: 0,
          duration: duration / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [y, reduceMotion, duration, delay]);

  const translateY = y.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] });
  return <Animated.View style={[style, { transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/** Gold ring that draws itself to 72%, with a soft pulsing glow and a footprints mark. */
export function HeroRing({ size = 180 }: { size?: number }) {
  const reduceMotion = useReduceMotion();
  const [draw] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [glow] = useState(() => new Animated.Value(0));
  const stroke = 14;
  const r = (size - stroke) / 2 - 2;
  const length = 2 * Math.PI * r;
  const share = 0.72;

  useEffect(() => {
    if (reduceMotion) {
      draw.setValue(1);
      return;
    }
    Animated.timing(draw, {
      toValue: 1,
      duration: 1400,
      delay: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 1600, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 1600, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [draw, glow, reduceMotion]);

  const offset = draw.interpolate({
    inputRange: [0, 1],
    outputRange: [length, length * (1 - share)],
  });

  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden>
      <Animated.View
        style={[
          styles.glow,
          {
            margin: size * 0.12,
            opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.7] }),
            transform: [
              { scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.08] }) },
            ],
          },
        ]}
      />
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <LinearGradient id="ringGold" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFF3C4" />
            <Stop offset="0.55" stopColor="#E7C766" />
            <Stop offset="1" stopColor={palette.gold500} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={stroke}
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#ringGold)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${length} ${length}`}
          strokeDashoffset={offset}
        />
      </Svg>
      <View style={[styles.ringCenter, { margin: stroke + 18 }]}>
        <Floating distance={5}>
          <Icon name="footprints" color={palette.gold300} size={size * 0.28} strokeWidth={1.8} />
        </Floating>
      </View>
    </View>
  );
}

/** Small glass chip used as decoration on the maroon hero. */
export function HeroChip({
  icon,
  label,
  ink,
  tint,
}: {
  icon: IconName;
  label?: string;
  ink: string;
  tint: string;
}) {
  return (
    <View style={[styles.chip, !label && styles.chipRound]}>
      <View style={[styles.chipIcon, { backgroundColor: tint }]}>
        <Icon name={icon} color={ink} size={15} strokeWidth={2.4} />
      </View>
      {label ? <Text style={styles.chipText}>{label}</Text> : null}
    </View>
  );
}

/** Red notice under the card title; shakes when it appears again. */
export function ErrorBanner({
  message,
  icon = 'alert',
  shakeKey,
}: {
  message: string;
  icon?: IconName;
  shakeKey: number;
}) {
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const [x] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion || !shakeKey) return;
    x.setValue(0);
    Animated.sequence(
      [8, -6, 4, -2, 0].map((toValue) =>
        Animated.timing(x, { toValue, duration: 60, useNativeDriver: true }),
      ),
    ).start();
  }, [shakeKey, x, reduceMotion]);

  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[
        styles.error,
        {
          backgroundColor: scheme === 'dark' ? 'rgba(239,107,107,0.14)' : '#FBEAE9',
          transform: [{ translateX: x }],
        },
      ]}
    >
      <Icon name={icon} color={colors.danger} size={20} />
      <Text style={[styles.errorText, { color: scheme === 'dark' ? '#F4B4B0' : '#8C1D18' }]}>
        {message}
      </Text>
    </Animated.View>
  );
}

const glass = 'rgba(255,255,255,0.14)';
const glassBorder = 'rgba(255,255,255,0.24)';

const styles = StyleSheet.create({
  langPill: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    backgroundColor: 'rgba(255,255,255,0.10)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  langText: { color: palette.neutral0, fontSize: 14, fontWeight: typography.weight.bold },
  glassButton: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: glass,
    borderWidth: 1,
    borderColor: glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(241,213,138,0.35)',
    filter: 'blur(18px)',
  },
  ringCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    height: 40,
    paddingStart: 7,
    paddingEnd: 14,
    borderRadius: radius.pill,
    backgroundColor: glass,
    borderWidth: 1,
    borderColor: glassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chipRound: { width: 40, paddingStart: 0, paddingEnd: 0, justifyContent: 'center' },
  chipIcon: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { color: palette.neutral0, fontSize: 14, fontWeight: typography.weight.heavy },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md + 2,
  },
  errorText: { flex: 1, fontSize: 14, fontWeight: typography.weight.semibold, textAlign: 'left' },
});
