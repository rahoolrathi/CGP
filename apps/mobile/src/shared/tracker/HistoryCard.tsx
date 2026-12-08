import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import {
  addDays,
  dayOfMonth,
  daysInMonth,
  firstOfMonth,
  formatDay,
  monthOf,
  shiftMonth,
  startOfWeek,
  weekday,
  type MonthRef,
} from '../dates';
import { useTheme } from '../theme/ThemeProvider';
import { ErrorState } from '../ui/ErrorState';
import { Icon } from '../ui/Icon';
import { FadeUp, GrowBar } from '../ui/motion';
import { PressableScale } from '../ui/PressableScale';
import { ProgressRing } from '../ui/ProgressRing';
import { HISTORY_DAYS, useCachedLoad } from './useDayBrowser';

export interface TrackedDay {
  date: string;
  value: number;
  goal: number;
}

export interface TrackerPalette {
  /** Selected bar, reached-goal fill. */
  strong: string;
  /** Bars that reached the goal. */
  mid: string;
  /** Bars below the goal. */
  soft: string;
  /** Dashed goal line. */
  line: string;
  /** Text on soft backgrounds. */
  ink: string;
}

type Period = 'week' | 'month';

interface HistoryCardProps {
  today: string;
  /** The day the screen shows; the card follows it and highlights it. */
  selected: string;
  /** Today's live total, so adding shows here without a reload. */
  todayValue: number;
  goal: number;
  /** Loads daily totals for `from..to` (inclusive, at most 42 days). Must be stable. */
  load: (from: string, to: string) => Promise<TrackedDay[]>;
  onPick: (date: string) => void;
  format: (value: number) => string;
  unit: string;
  tint: TrackerPalette;
}

const CHART = 96;
/** A Sunday, used only to print the weekday initials. */
const A_SUNDAY = '2026-01-04';

/** Week bars or a month of rings, both tappable to open that day. */
export function HistoryCard({
  today,
  selected,
  todayValue,
  goal,
  load,
  onPick,
  format,
  unit,
  tint,
}: HistoryCardProps) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const [period, setPeriod] = useState<Period>('week');
  // The page shown follows the selected day, but the arrows can page on their own.
  const [anchor, setAnchor] = useState(selected);
  const [followed, setFollowed] = useState(selected);
  if (selected !== followed) {
    setFollowed(selected);
    setAnchor(selected);
  }

  const oldest = addDays(today, -HISTORY_DAYS);
  const range = useMemo(() => {
    if (period === 'week') {
      const from = startOfWeek(anchor);
      return { from, to: addDays(from, 6) };
    }
    const month = monthOf(anchor);
    const from = firstOfMonth(month);
    return { from, to: addDays(from, daysInMonth(month) - 1) };
  }, [anchor, period]);

  const loadKey = useCallback(
    (key: string) => {
      const [from = '', to = ''] = key.split('|');
      return load(from, to);
    },
    [load],
  );
  const remote = useCachedLoad(`${range.from}|${range.to}`, loadKey);

  const days = useMemo(() => {
    const map = new Map<string, number>();
    remote.data?.forEach((d) => map.set(d.date, d.value));
    if (today >= range.from && today <= range.to) map.set(today, todayValue);
    return map;
  }, [remote.data, today, todayValue, range]);

  const canBack = range.from > oldest;
  const canForward = range.to < today;
  const page = (by: number) => {
    if (period === 'week') setAnchor(addDays(anchor, by * 7));
    else setAnchor(firstOfMonth(shiftMonth(monthOf(anchor), by)));
  };

  const title =
    period === 'week'
      ? `${formatDay(range.from, i18n.language, { day: 'numeric', month: 'short' })} – ${formatDay(range.to, i18n.language, { day: 'numeric', month: 'short' })}`
      : formatDay(range.from, i18n.language, { month: 'long', year: 'numeric' });

  const past = [...days.entries()].filter(([d]) => d <= today);
  const hit = past.filter(([, v]) => v >= goal).length;
  const logged = past.filter(([, v]) => v > 0);
  const average = logged.length
    ? Math.round(logged.reduce((sum, [, v]) => sum + v, 0) / logged.length)
    : 0;

  const shadow = dark ? undefined : '0 4px 14px rgba(94, 14, 38, 0.05)';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          boxShadow: shadow,
          borderWidth: dark ? StyleSheet.hairlineWidth : 0,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.top}>
        <Text style={[styles.heading, { color: colors.textSecondary }]} accessibilityRole="header">
          {t('tracker.history')}
        </Text>
        <View
          accessibilityRole="radiogroup"
          style={[styles.segment, { backgroundColor: colors.surfaceMuted }]}
        >
          {(['week', 'month'] as const).map((p) => {
            const on = p === period;
            return (
              <PressableScale
                key={p}
                onPress={() => setPeriod(p)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[
                  styles.segmentButton,
                  on && {
                    backgroundColor: colors.surface,
                    boxShadow: dark ? undefined : '0 2px 8px rgba(24, 21, 20, 0.08)',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: on ? colors.textPrimary : colors.textSecondary },
                  ]}
                >
                  {t(`tracker.${p}`)}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>

      <View style={styles.nav}>
        <PageArrow
          back
          disabled={!canBack}
          label={t('tracker.previousPeriod')}
          onPress={() => page(-1)}
        />
        <Text
          style={[styles.range, { color: colors.textPrimary }]}
          accessibilityLiveRegion="polite"
          numberOfLines={1}
        >
          {title}
        </Text>
        <PageArrow disabled={!canForward} label={t('tracker.nextPeriod')} onPress={() => page(1)} />
      </View>

      <View style={styles.stats}>
        <Stat
          icon="trophy"
          value={`${hit.toLocaleString(i18n.language)}/${past.length.toLocaleString(i18n.language)}`}
          label={t('tracker.goalDays')}
          color={colors.success}
        />
        <Stat
          icon="activity"
          value={`${format(average)} ${unit}`}
          label={t('tracker.average')}
          color={tint.ink}
        />
      </View>

      {remote.status === 'error' ? (
        <ErrorState compact message={t('tracker.loadError')} onRetry={remote.retry} />
      ) : period === 'week' ? (
        <FadeUp key={`w${range.from}`}>
          <WeekBars
            from={range.from}
            today={today}
            selected={selected}
            goal={goal}
            days={days}
            loading={remote.status === 'loading'}
            onPick={onPick}
            format={format}
            unit={unit}
            tint={tint}
          />
        </FadeUp>
      ) : (
        <FadeUp key={`m${range.from}`}>
          <MonthGrid
            month={monthOf(range.from)}
            today={today}
            oldest={oldest}
            selected={selected}
            goal={goal}
            days={days}
            onPick={onPick}
            format={format}
            unit={unit}
            tint={tint}
          />
        </FadeUp>
      )}
    </View>
  );
}

function WeekBars({
  from,
  today,
  selected,
  goal,
  days,
  loading,
  onPick,
  format,
  unit,
  tint,
}: {
  from: string;
  today: string;
  selected: string;
  goal: number;
  days: ReadonlyMap<string, number>;
  loading: boolean;
  onPick: (date: string) => void;
  format: (value: number) => string;
  unit: string;
  tint: TrackerPalette;
}) {
  const { i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dates = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const max = Math.max(goal * 1.2, ...dates.map((d) => days.get(d) ?? 0));

  return (
    <View>
      <View style={styles.chart}>
        <View style={[styles.goalLine, { bottom: (goal / max) * CHART, borderColor: tint.line }]} />
        {dates.map((date, i) => {
          const value = days.get(date) ?? 0;
          const future = date > today;
          const on = date === selected;
          const label = formatDay(date, i18n.language, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          });
          return (
            <PressableScale
              key={date}
              disabled={future}
              onPress={() => onPick(date)}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: future }}
              accessibilityLabel={future ? label : `${label}, ${format(value)} ${unit}`}
              pressedScale={0.92}
              style={styles.barCol}
            >
              {future ? (
                <View style={[styles.ghost, { borderColor: colors.border }]} />
              ) : loading && !days.has(date) ? (
                <View style={[styles.bar, { height: 10, backgroundColor: colors.surfaceMuted }]} />
              ) : (
                <GrowBar
                  index={i}
                  style={[
                    styles.bar,
                    {
                      height: Math.max((value / max) * CHART, 6),
                      backgroundColor: on
                        ? tint.strong
                        : value >= goal
                          ? tint.mid
                          : scheme === 'dark'
                            ? colors.surfaceMuted
                            : tint.soft,
                    },
                  ]}
                />
              )}
            </PressableScale>
          );
        })}
      </View>
      <View style={styles.days}>
        {dates.map((date) => {
          const on = date === selected;
          return (
            <View key={date} style={styles.dayCol}>
              <Text
                style={[
                  styles.dayName,
                  { color: on ? colors.textPrimary : colors.textSecondary },
                  on && styles.dayOn,
                ]}
              >
                {formatDay(date, i18n.language, { weekday: 'narrow' })}
              </Text>
              <View style={[styles.dayNum, on && { backgroundColor: tint.strong }]}>
                <Text
                  style={[
                    styles.dayNumText,
                    {
                      color: on
                        ? colors.onPrimary
                        : date === today
                          ? tint.ink
                          : colors.textSecondary,
                    },
                    (on || date === today) && styles.dayOn,
                  ]}
                >
                  {dayOfMonth(date).toLocaleString(i18n.language)}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function MonthGrid({
  month,
  today,
  oldest,
  selected,
  goal,
  days,
  onPick,
  format,
  unit,
  tint,
}: {
  month: MonthRef;
  today: string;
  oldest: string;
  selected: string;
  goal: number;
  days: ReadonlyMap<string, number>;
  onPick: (date: string) => void;
  format: (value: number) => string;
  unit: string;
  tint: TrackerPalette;
}) {
  const { i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const [width, setWidth] = useState(0);
  const first = firstOfMonth(month);
  const cells = useMemo(() => {
    const list: (string | null)[] = Array.from({ length: weekday(first) }, () => null);
    for (let d = 0; d < daysInMonth(month); d += 1) list.push(addDays(first, d));
    while (list.length % 7) list.push(null);
    return list;
  }, [first, month]);

  const cell = width / 7;
  const ring = Math.max(Math.min(cell - 8, 40), 26);
  const track = scheme === 'dark' ? colors.surfaceMuted : tint.soft;

  return (
    <View>
      <View style={styles.row} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 7 }, (_, i) => (
          <Text key={i} style={[styles.weekday, { color: colors.textSecondary }]}>
            {formatDay(addDays(A_SUNDAY, i), i18n.language, { weekday: 'narrow' })}
          </Text>
        ))}
      </View>
      <View style={styles.grid} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 &&
          cells.map((date, index) => {
            if (!date) return <View key={`e${index}`} style={{ width: cell, height: ring + 10 }} />;
            const value = days.get(date) ?? 0;
            const outside = date > today || date < oldest;
            const reached = !outside && value >= goal;
            const on = date === selected;
            const label = formatDay(date, i18n.language, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            });
            return (
              <PressableScale
                key={date}
                disabled={outside}
                onPress={() => onPick(date)}
                accessibilityRole="button"
                accessibilityLabel={outside ? label : `${label}, ${format(value)} ${unit}`}
                accessibilityState={{ disabled: outside, selected: on }}
                pressedScale={0.9}
                style={[styles.cell, { width: cell, height: ring + 10 }]}
              >
                <View
                  style={[
                    styles.ringWrap,
                    { borderRadius: (ring + 8) / 2, borderColor: on ? tint.strong : 'transparent' },
                  ]}
                >
                  <ProgressRing
                    size={ring}
                    stroke={3}
                    progress={outside ? 0 : value / goal}
                    track={outside ? 'transparent' : track}
                    color={tint.mid}
                    fill={reached ? tint.strong : undefined}
                  >
                    <Text
                      style={[
                        styles.cellText,
                        {
                          color: reached
                            ? colors.onPrimary
                            : outside
                              ? colors.border
                              : colors.textPrimary,
                        },
                        date === today && styles.dayOn,
                      ]}
                    >
                      {dayOfMonth(date).toLocaleString(i18n.language)}
                    </Text>
                  </ProgressRing>
                </View>
              </PressableScale>
            );
          })}
      </View>
    </View>
  );
}

function Stat({
  icon,
  value,
  label,
  color,
}: {
  icon: 'trophy' | 'activity';
  value: string;
  label: string;
  color: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.background }]}>
      <Icon name={icon} color={color} size={16} strokeWidth={2.4} />
      <View style={styles.statText}>
        <Text style={[styles.statValue, { color: colors.textPrimary }]} numberOfLines={1}>
          {value}
        </Text>
        <Text style={[styles.statLabel, { color: colors.textSecondary }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
}

function PageArrow({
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
        <Icon name="chevron" color={colors.textPrimary} size={18} strokeWidth={2.4} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: {
    fontSize: 13,
    fontWeight: typography.weight.heavy,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  segment: { flexDirection: 'row', padding: 3, borderRadius: radius.pill },
  segmentButton: {
    minWidth: 64,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 13, fontWeight: typography.weight.bold },
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  range: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: typography.weight.heavy },
  arrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flip: { transform: [{ scaleX: -1 }] },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.md + 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  statText: { flex: 1, minWidth: 0 },
  statValue: {
    fontSize: 15,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  statLabel: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  chart: { height: CHART, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  goalLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed' },
  barCol: { flex: 1, height: CHART, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '100%', maxWidth: 28, borderRadius: 8 },
  ghost: {
    width: '100%',
    maxWidth: 28,
    height: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  days: { flexDirection: 'row', gap: 10, marginTop: 8 },
  dayCol: { flex: 1, alignItems: 'center', gap: 4 },
  dayName: { fontSize: 12, fontWeight: typography.weight.semibold },
  dayNum: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumText: {
    fontSize: 12,
    fontWeight: typography.weight.semibold,
    fontVariant: ['tabular-nums'],
  },
  dayOn: { fontWeight: typography.weight.heavy },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: typography.weight.semibold },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { alignItems: 'center', justifyContent: 'center' },
  ringWrap: { borderWidth: 2, padding: 2 },
  cellText: { fontSize: 12, fontWeight: typography.weight.semibold, fontVariant: ['tabular-nums'] },
});
