import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  I18nManager,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import {
  addDays,
  daysInMonth,
  firstOfMonth,
  formatDay,
  type MonthRef,
} from '../../../shared/dates';
import { formatMetric, metricValue, reachedGoal } from '../data/logic';
import { metrics, type HistoryDay, type Metric, type MetricGoals } from '../data/model';
import { ArrowButton } from './MonthCalendar';

const PLOT_HEIGHT = 150;
const views = ['week', 'month'] as const;
type ChartView = (typeof views)[number];

interface ActivityChartProps {
  today: string;
  firstDay: string;
  goals: MetricGoals;
  days: ReadonlyMap<string, HistoryDay>;
  /** Shared with the calendar, so both show the same month. */
  month: MonthRef;
  weekStart: string;
  onChangeWeek: (by: number) => void;
  onOpenDay: (date: string) => void;
  /** Opened from a Home tile: show this metric. `at` changes on each tap. */
  focus?: { metric: Metric; at: string } | null;
}

/** Bar chart of one metric by week (tap a bar) or by month (drag across the bars). */
export function ActivityChart({
  today,
  firstDay,
  goals,
  days,
  month,
  weekStart,
  onChangeWeek,
  onOpenDay,
  focus = null,
}: ActivityChartProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const [metric, setMetric] = useState<Metric>(focus?.metric ?? 'steps');
  const [view, setView] = useState<ChartView>('week');
  const [focusAt, setFocusAt] = useState(focus?.at ?? null);
  if (focus && focus.at !== focusAt) {
    setFocusAt(focus.at);
    setMetric(focus.metric);
    setView('week');
  }
  const [picked, setPicked] = useState<string | null>(null);
  const [plotWidth, setPlotWidth] = useState(0);

  const dates = useMemo(() => {
    if (view === 'week') return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
    const first = firstOfMonth(month);
    return Array.from({ length: daysInMonth(month) }, (_, i) => addDays(first, i));
  }, [view, weekStart, month]);

  const goal = goals[metric];
  const values = dates.map((date) => metricValue(days.get(date), metric));
  const scaleMax = Math.max(goal * 1.15, ...values) || 1;
  const elapsed = dates.filter((date) => date <= today && date >= firstDay);
  const reachedCount = elapsed.filter((date) => reachedGoal(days.get(date), goals)).length;
  const best = elapsed.reduce<string | null>(
    (top, date) =>
      top === null || (days.get(date)?.steps ?? 0) > (days.get(top)?.steps ?? 0) ? date : top,
    null,
  );

  const defaultPick = view === 'week' ? (dates.includes(today) ? today : (dates[6] ?? null)) : null;
  const selected = picked && dates.includes(picked) ? picked : defaultPick;
  const selectedValue = selected ? metricValue(days.get(selected), metric) : 0;
  const average = elapsed.length
    ? elapsed.reduce((sum, date) => sum + metricValue(days.get(date), metric), 0) / elapsed.length
    : 0;

  const pickAt = (x: number) => {
    if (plotWidth <= 0) return;
    const share = Math.min(Math.max(x / plotWidth, 0), 0.9999);
    const index = Math.floor((I18nManager.isRTL ? 1 - share : share) * dates.length);
    const date = dates[index];
    if (date && date <= today) setPicked(date);
  };
  const scrub = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => pickAt(e.nativeEvent.locationX),
    onResponderMove: (e: GestureResponderEvent) => pickAt(e.nativeEvent.locationX),
  };

  const barColor = (date: string, value: number) => {
    if (date === selected) return palette.gold500;
    if (value >= goal && !days.get(date)?.isFlagged) return colors.primary;
    return dark ? palette.maroon700 : palette.maroon100;
  };

  const goalY = PLOT_HEIGHT - (goal / scaleMax) * PLOT_HEIGHT;
  const unit = t(`history.chart.units.${metric}`);
  const canNextWeek = addDays(weekStart, 7) <= today;
  const canPrevWeek = addDays(weekStart, -1) >= firstDay;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.headRow}>
        <Text style={[styles.heading, { color: colors.textPrimary }]} accessibilityRole="header">
          {t('history.chart.title')}
        </Text>
        <View
          style={[styles.segment, { backgroundColor: colors.surfaceMuted }]}
          accessibilityRole="tablist"
        >
          {views.map((v) => {
            const on = v === view;
            return (
              <PressableScale
                key={v}
                onPress={() => {
                  setView(v);
                  setPicked(null);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[
                  styles.segmentButton,
                  on && {
                    backgroundColor: colors.surface,
                    boxShadow: '0 1px 4px rgba(0,0,0,0.12)',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: on ? colors.primary : colors.textSecondary },
                  ]}
                >
                  {t(`history.chart.${v}`)}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pills}
      >
        {metrics.map((m) => {
          const on = m === metric;
          return (
            <PressableScale
              key={m}
              onPress={() => setMetric(m)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[
                styles.pill,
                on
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text
                style={[styles.pillText, { color: on ? colors.onPrimary : colors.textSecondary }]}
              >
                {t(`history.chart.metrics.${m}`)}
              </Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      <View style={styles.rangeRow}>
        {view === 'week' ? (
          <>
            <ArrowButton
              direction="back"
              disabled={!canPrevWeek}
              label={t('history.chart.previousWeek')}
              onPress={() => onChangeWeek(-1)}
            />
            <Text
              style={[styles.range, { color: colors.textPrimary }]}
              accessibilityLiveRegion="polite"
            >
              {`${formatDay(weekStart, lang, { day: 'numeric', month: 'short' })} – ${formatDay(addDays(weekStart, 6), lang, { day: 'numeric', month: 'short' })}`}
            </Text>
            <ArrowButton
              direction="forward"
              disabled={!canNextWeek}
              label={t('history.chart.nextWeek')}
              onPress={() => onChangeWeek(1)}
            />
          </>
        ) : (
          <Text style={[styles.range, { color: colors.textPrimary }]}>
            {formatDay(firstOfMonth(month), lang, { month: 'long', year: 'numeric' })}
          </Text>
        )}
      </View>

      <View style={styles.readout} accessibilityLiveRegion="polite">
        <View style={styles.readoutText}>
          <Text style={[styles.readoutLabel, { color: colors.textSecondary }]}>
            {selected
              ? formatDay(selected, lang, { weekday: 'long', day: 'numeric', month: 'short' })
              : t('history.chart.dailyAverage')}
          </Text>
          <Text style={[styles.readoutValue, { color: colors.textPrimary }]}>
            {formatMetric(selected ? selectedValue : average, metric, lang)}
            <Text style={[styles.readoutUnit, { color: colors.textSecondary }]}>{` ${unit}`}</Text>
          </Text>
        </View>
        {selected && selected <= today && (
          <PressableScale
            onPress={() => onOpenDay(selected)}
            accessibilityRole="button"
            style={[
              styles.viewDay,
              { backgroundColor: dark ? palette.maroon700 : palette.maroon50 },
            ]}
          >
            <Text style={[styles.viewDayText, { color: colors.primary }]}>
              {t('history.chart.viewDay')}
            </Text>
            <Icon name="chevron" color={colors.primary} size={16} strokeWidth={2.6} />
          </PressableScale>
        )}
      </View>

      <View
        style={styles.plot}
        onLayout={(e) => setPlotWidth(e.nativeEvent.layout.width)}
        {...(view === 'month' ? scrub : {})}
      >
        {plotWidth > 0 && (
          <Svg width={plotWidth} height={PLOT_HEIGHT} style={styles.goalLine} pointerEvents="none">
            <Line
              x1={0}
              x2={plotWidth}
              y1={goalY}
              y2={goalY}
              stroke={palette.gold500}
              strokeWidth={1.5}
              strokeDasharray="5 5"
            />
          </Svg>
        )}
        <View
          style={[styles.bars, { gap: view === 'week' ? 10 : 2 }]}
          pointerEvents={view === 'month' ? 'none' : 'box-none'}
        >
          {dates.map((date, index) => {
            const value = values[index] ?? 0;
            const future = date > today;
            const height = future
              ? 6
              : Math.max((value / scaleMax) * PLOT_HEIGHT, value > 0 ? 6 : 4);
            const on = date === selected;
            const bar = (
              <View
                style={[
                  styles.bar,
                  {
                    height,
                    borderRadius: view === 'week' ? 10 : 3,
                    backgroundColor: future ? colors.surfaceMuted : barColor(date, value),
                  },
                ]}
              />
            );
            if (view === 'month')
              return (
                <View key={date} style={styles.column}>
                  {bar}
                </View>
              );
            return (
              <PressableScale
                key={date}
                disabled={future}
                onPress={() => setPicked(date)}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: future }}
                accessibilityLabel={`${formatDay(date, lang, { weekday: 'long', day: 'numeric', month: 'long' })}, ${formatMetric(value, metric, lang)} ${unit}`}
                style={[
                  styles.column,
                  on && { backgroundColor: dark ? 'rgba(201,162,39,0.14)' : palette.gold100 },
                  styles.weekColumn,
                ]}
              >
                {bar}
              </PressableScale>
            );
          })}
        </View>
      </View>

      {view === 'week' ? (
        <View style={styles.labels}>
          {dates.map((date) => (
            <View key={date} style={styles.labelCell}>
              <Text
                style={[
                  styles.dow,
                  { color: date === selected ? colors.primary : colors.textSecondary },
                ]}
              >
                {formatDay(date, lang, { weekday: 'narrow' })}
              </Text>
              <Text style={[styles.dom, { color: colors.textSecondary }]}>
                {formatDay(date, lang, { day: 'numeric' })}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={[styles.hint, { color: colors.textSecondary }]}>
          {t('history.chart.dragHint')}
        </Text>
      )}

      <View style={[styles.footer, { backgroundColor: colors.background }]}>
        <View style={styles.footerHalf}>
          <Text style={[styles.footerLabel, { color: colors.textSecondary }]}>
            {t('history.chart.goalReached')}
          </Text>
          <Text style={[styles.footerValue, { color: colors.textPrimary }]}>
            {t('history.chart.goalDays', { count: reachedCount, total: elapsed.length })}
          </Text>
          <View style={[styles.goalTrack, { backgroundColor: colors.surfaceMuted }]}>
            <View
              style={[
                styles.goalFill,
                {
                  backgroundColor: colors.primary,
                  width: `${elapsed.length ? Math.round((reachedCount / elapsed.length) * 100) : 0}%`,
                },
              ]}
            />
          </View>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <PressableScale
          disabled={!best}
          onPress={() => best && onOpenDay(best)}
          accessibilityRole="button"
          style={styles.footerHalf}
        >
          <Text style={[styles.footerLabel, { color: colors.textSecondary }]}>
            {t('history.chart.bestDay')}
          </Text>
          <Text style={[styles.footerValue, { color: colors.textPrimary }]} numberOfLines={1}>
            {best
              ? `${(days.get(best)?.steps ?? 0).toLocaleString(lang)} · ${formatDay(best, lang, { day: 'numeric', month: 'short' })}`
              : '—'}
          </Text>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
    boxShadow: '0 4px 16px rgba(94,14,38,0.06)',
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  heading: { fontSize: 17, fontWeight: typography.weight.heavy },
  segment: { flexDirection: 'row', padding: 3, borderRadius: radius.pill },
  segmentButton: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 13, fontWeight: typography.weight.bold },
  pills: { gap: spacing.sm },
  pill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  pillText: { fontSize: 13, fontWeight: typography.weight.bold },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  range: { flex: 1, textAlign: 'center', fontSize: 14, fontWeight: typography.weight.bold },
  readout: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  readoutText: { flex: 1, gap: 2 },
  readoutLabel: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  readoutValue: { fontSize: 26, fontWeight: typography.weight.heavy, textAlign: 'left' },
  readoutUnit: { fontSize: 14, fontWeight: typography.weight.semibold },
  viewDay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 36,
    paddingStart: 12,
    paddingEnd: 8,
    borderRadius: radius.pill,
  },
  viewDayText: { fontSize: 13, fontWeight: typography.weight.bold },
  plot: { height: PLOT_HEIGHT },
  goalLine: { position: 'absolute', top: 0, start: 0 },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end' },
  column: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  weekColumn: { borderRadius: 12, paddingHorizontal: 4, paddingBottom: 0 },
  bar: { width: '100%' },
  labels: { flexDirection: 'row', gap: 10, marginTop: -4 },
  labelCell: { flex: 1, alignItems: 'center' },
  dow: { fontSize: 12, fontWeight: typography.weight.bold },
  dom: { fontSize: 11 },
  hint: { fontSize: 11, textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  footerHalf: { flex: 1, gap: 4 },
  footerLabel: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  footerValue: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  goalTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  goalFill: { height: 6, borderRadius: 3 },
  divider: { width: 1, alignSelf: 'stretch' },
});
