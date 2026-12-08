import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, I18nManager, StyleSheet, Text, View } from 'react-native';
import { addDays, formatDay } from '../dates';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { useReduceMotion } from '../useReduceMotion';

interface DayBarProps {
  date: string;
  today: string;
  canGoBack: boolean;
  canGoForward: boolean;
  onStep: (by: number) => void;
  onToday: () => void;
  /** Accent for the Today pill, e.g. water blue or calorie ember. */
  accent: string;
  accentSoft: string;
}

/** ‹ Day › switcher for tracker screens. The label slides with the step; a Today pill pops in on past days. */
export function DayBar({
  date,
  today,
  canGoBack,
  canGoForward,
  onStep,
  onToday,
  accent,
  accentSoft,
}: DayBarProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [slide] = useState(() => new Animated.Value(0));
  const [pill] = useState(() => new Animated.Value(date === today ? 0 : 1));
  const previous = useRef(date);
  const isToday = date === today;

  useEffect(() => {
    const before = previous.current;
    previous.current = date;
    if (before === date || reduceMotion) return;
    // Slide in from the side we moved towards.
    const later = date > before ? 1 : -1;
    slide.setValue(later * 28 * (I18nManager.isRTL ? -1 : 1));
    const animation = Animated.spring(slide, {
      toValue: 0,
      damping: 18,
      stiffness: 240,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [date, slide, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) {
      pill.setValue(isToday ? 0 : 1);
      return;
    }
    const animation = Animated.spring(pill, {
      toValue: isToday ? 0 : 1,
      speed: 18,
      bounciness: 9,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [isToday, pill, reduceMotion]);

  const title =
    date === today
      ? t('tracker.today')
      : date === addDays(today, -1)
        ? t('tracker.yesterday')
        : formatDay(date, i18n.language, { weekday: 'long' });
  const sub = formatDay(date, i18n.language, {
    day: 'numeric',
    month: 'long',
    ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
  });

  return (
    <View style={styles.bar}>
      <Arrow
        back
        disabled={!canGoBack}
        label={t('tracker.previousDay')}
        onPress={() => onStep(-1)}
      />
      <Animated.View
        style={[
          styles.center,
          {
            opacity: slide.interpolate({
              inputRange: [-28, 0, 28],
              outputRange: [0.3, 1, 0.3],
            }),
            transform: [{ translateX: slide }],
          },
        ]}
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${title}, ${sub}`}
      >
        <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
          {sub}
        </Text>
      </Animated.View>
      <Animated.View
        pointerEvents={isToday ? 'none' : 'auto'}
        style={[styles.pillWrap, { opacity: pill, transform: [{ scale: pill }] }]}
      >
        <PressableScale
          onPress={onToday}
          accessibilityRole="button"
          accessibilityLabel={t('tracker.backToToday')}
          style={[styles.pill, { backgroundColor: accentSoft }]}
        >
          <Icon name="calendar" color={accent} size={15} strokeWidth={2.4} />
          <Text style={[styles.pillText, { color: accent }]}>{t('tracker.today')}</Text>
        </PressableScale>
      </Animated.View>
      <Arrow disabled={!canGoForward} label={t('tracker.nextDay')} onPress={() => onStep(1)} />
    </View>
  );
}

function Arrow({
  back,
  disabled,
  label,
  onPress,
}: {
  back?: boolean;
  disabled: boolean;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={[styles.arrow, { backgroundColor: colors.surfaceMuted, opacity: disabled ? 0.35 : 1 }]}
    >
      <View style={back ? styles.flip : undefined}>
        <Icon name="chevron" color={colors.textPrimary} size={20} strokeWidth={2.4} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  center: { flex: 1, minWidth: 0 },
  title: { fontSize: 18, fontWeight: typography.weight.heavy, textAlign: 'left' },
  sub: { fontSize: 13, fontWeight: typography.weight.semibold, textAlign: 'left' },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flip: { transform: [{ scaleX: -1 }] },
  pillWrap: {},
  pill: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillText: { fontSize: 13, fontWeight: typography.weight.heavy },
});
