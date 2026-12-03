import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  I18nManager,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import {
  addDays,
  dayOfMonth,
  daysInMonth,
  firstOfMonth,
  formatDay,
  weekday,
  type MonthRef,
} from '../../../shared/dates';
import { goalShare, reachedGoal } from '../data/logic';
import type { HistoryDay, MetricGoals } from '../data/model';
import { ProgressRing } from '../../../shared/ui/ProgressRing';

const SWIPE_DISTANCE = 50;
/** A Sunday, used only to print the weekday initials. */
const A_SUNDAY = '2026-01-04';

interface MonthCalendarProps {
  month: MonthRef;
  today: string;
  goals: MetricGoals;
  days: ReadonlyMap<string, HistoryDay>;
  canGoBack: boolean;
  canGoForward: boolean;
  onChangeMonth: (by: number) => void;
  onPickDay: (date: string) => void;
}

/** Month of day rings: filled when the goal was reached, a partial arc otherwise. Swipe to change month. */
export function MonthCalendar({
  month,
  today,
  goals,
  days,
  canGoBack,
  canGoForward,
  onChangeMonth,
  onPickDay,
}: MonthCalendarProps) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const reduceMotion = useReduceMotion();
  const [width, setWidth] = useState(0);
  const [slide] = useState(() => new Animated.Value(0));
  const lastShift = useRef(0);

  const first = firstOfMonth(month);
  const cells = useMemo(() => {
    const lead = weekday(first);
    const count = daysInMonth(month);
    const list: (string | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 0; d < count; d += 1) list.push(addDays(first, d));
    while (list.length % 7) list.push(null);
    return list;
  }, [first, month]);

  useEffect(() => {
    if (reduceMotion || lastShift.current === 0) return;
    slide.setValue(lastShift.current);
    Animated.spring(slide, {
      toValue: 0,
      useNativeDriver: true,
      damping: 20,
      stiffness: 220,
    }).start();
  }, [first, slide, reduceMotion]);

  const go = (by: number) => {
    if ((by < 0 && !canGoBack) || (by > 0 && !canGoForward)) return;
    lastShift.current = by * 40 * (I18nManager.isRTL ? -1 : 1);
    onChangeMonth(by);
  };
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: GestureResponderEvent) => {
    touchStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
  };
  const onTouchEnd = (e: GestureResponderEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = e.nativeEvent.pageX - start.x;
    const dy = e.nativeEvent.pageY - start.y;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const towardsStart = I18nManager.isRTL ? dx < 0 : dx > 0;
    go(towardsStart ? -1 : 1);
  };

  const cell = width / 7;
  const ring = Math.max(Math.min(cell - 6, 42), 28);
  const track = dark ? colors.surfaceMuted : palette.maroon50;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.header}>
        <ArrowButton
          direction="back"
          disabled={!canGoBack}
          label={t('history.calendar.previous')}
          onPress={() => go(-1)}
        />
        <Text
          style={[styles.title, { color: colors.textPrimary }]}
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
        >
          {formatDay(first, i18n.language, { month: 'long', year: 'numeric' })}
        </Text>
        <ArrowButton
          direction="forward"
          disabled={!canGoForward}
          label={t('history.calendar.next')}
          onPress={() => go(1)}
        />
      </View>

      <View
        style={styles.row}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {Array.from({ length: 7 }, (_, i) => (
          <Text key={i} style={[styles.weekday, { color: colors.textSecondary }]}>
            {formatDay(addDays(A_SUNDAY, i), i18n.language, { weekday: 'narrow' })}
          </Text>
        ))}
      </View>

      <Animated.View
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[
          styles.grid,
          {
            opacity: slide.interpolate({ inputRange: [-40, 0, 40], outputRange: [0.2, 1, 0.2] }),
            transform: [{ translateX: slide }],
          },
        ]}
      >
        {width > 0 &&
          cells.map((date, index) => {
            if (!date) return <View key={`e${index}`} style={{ width: cell, height: ring + 8 }} />;
            const day = days.get(date);
            const future = date > today;
            const reached = reachedGoal(day, goals);
            const isToday = date === today;
            const label = formatDay(date, i18n.language, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            });
            const status = future
              ? t('history.calendar.future')
              : day
                ? t(reached ? 'history.calendar.reached' : 'history.calendar.steps', {
                    steps: day.steps.toLocaleString(i18n.language),
                  })
                : t('history.calendar.noData');
            return (
              <PressableScale
                key={date}
                disabled={future}
                onPress={() => onPickDay(date)}
                accessibilityRole="button"
                accessibilityLabel={`${label}, ${status}${day?.isFlagged ? `, ${t('history.calendar.underReview')}` : ''}`}
                accessibilityState={{ disabled: future, selected: isToday }}
                style={[styles.cell, { width: cell, height: ring + 8 }]}
                pressedScale={0.9}
              >
                <View
                  style={
                    isToday
                      ? [
                          styles.today,
                          { borderColor: colors.textPrimary, borderRadius: (ring + 6) / 2 },
                        ]
                      : undefined
                  }
                >
                  <ProgressRing
                    size={ring}
                    stroke={3}
                    progress={reached ? 1 : goalShare(day, goals)}
                    track={future ? 'transparent' : track}
                    color={colors.primary}
                    fill={reached ? colors.primary : undefined}
                  >
                    <Text
                      style={[
                        styles.date,
                        {
                          color: reached
                            ? colors.onPrimary
                            : future
                              ? colors.border
                              : colors.textPrimary,
                        },
                        isToday && styles.dateToday,
                      ]}
                    >
                      {dayOfMonth(date).toLocaleString(i18n.language)}
                    </Text>
                  </ProgressRing>
                </View>
                {day?.isFlagged && <View style={[styles.flag, { borderColor: colors.surface }]} />}
              </PressableScale>
            );
          })}
      </Animated.View>

      <View style={styles.legend}>
        <Legend
          swatch={<View style={[styles.swatch, { backgroundColor: colors.primary }]} />}
          label={t('history.calendar.legendReached')}
        />
        <Legend
          swatch={
            <View style={[styles.swatch, styles.swatchRing, { borderColor: colors.primary }]} />
          }
          label={t('history.calendar.legendPartial')}
        />
        <Legend
          swatch={<View style={[styles.swatch, { backgroundColor: palette.gold500 }]} />}
          label={t('history.calendar.underReview')}
        />
      </View>
      <Text style={[styles.hint, { color: colors.textSecondary }]}>
        {t('history.calendar.swipeHint')}
      </Text>
    </View>
  );
}

function Legend({ swatch, label }: { swatch: ReactNode; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.legendItem}>
      {swatch}
      <Text style={[styles.legendText, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

export function ArrowButton({
  direction,
  disabled,
  label,
  onPress,
}: {
  direction: 'back' | 'forward';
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
      <View style={direction === 'back' ? styles.flip : undefined}>
        <Icon name="chevron" color={colors.textPrimary} size={20} strokeWidth={2.4} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
    boxShadow: '0 4px 16px rgba(94,14,38,0.06)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  title: { fontSize: 17, fontWeight: typography.weight.heavy },
  arrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flip: { transform: [{ scaleX: -1 }] },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: typography.weight.semibold },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 2, padding: 1 },
  date: { fontSize: 13, fontWeight: typography.weight.semibold },
  dateToday: { fontWeight: typography.weight.heavy },
  flag: {
    position: 'absolute',
    top: 2,
    end: '18%',
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    backgroundColor: palette.gold500,
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  swatchRing: { borderWidth: 2, backgroundColor: 'transparent' },
  legendText: { fontSize: 12, fontWeight: typography.weight.medium },
  hint: { fontSize: 11, textAlign: 'right' },
});
