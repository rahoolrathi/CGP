import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../../shared/navigation/AppHeader';
import { useTabBarClearance } from '../../shared/navigation/TabBar';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Toast, useToast } from '../../shared/ui/Toast';
import {
  addDays,
  compareMonths,
  monthOf,
  shiftMonth,
  startOfWeek,
  type MonthRef,
} from '../../shared/dates';
import { historyActions, useHistoryState } from './data/historyStore';
import { BadgesSection } from './ui/BadgesSection';
import { DaySheet } from './ui/HistorySheets';
import { MonthCalendar } from './ui/MonthCalendar';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { WeekChart, type ChartDay } from '../home/bento/WeekChart';
import { ROW_GAP } from '../home/bento/tileStyle';
import { HistorySkeleton } from './ui/HistorySkeleton';
import { ErrorState } from '../../shared/ui/ErrorState';
import { TourTarget } from '../tour/TourTarget';
import { tourScrollRef } from '../tour/tourStore';

/**
 * History: a month calendar, the last 7 days and badges; the streak chip in the header
 * opens Streak. Reads everything through the history store, so the data source can change
 * (fake today, the API later) without touching this screen.
 */
export function HistoryScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const state = useHistoryState();
  const clearance = useTabBarClearance();
  const toast = useToast();
  const summary = state.summary;

  const [month, setMonth] = useState<MonthRef | null>(null);
  const [openDay, setOpenDay] = useState<string | null>(null);

  useEffect(() => {
    void historyActions.load();
  }, []);

  const today = summary?.today ?? null;
  const shownMonth = month ?? (today ? monthOf(today) : null);
  const shownWeek = today ? startOfWeek(today) : null;

  useEffect(() => {
    if (!shownMonth || !shownWeek) return;
    void historyActions.ensureMonths([
      shownMonth,
      monthOf(shownWeek),
      monthOf(addDays(shownWeek, 6)),
      monthOf(addDays(shownWeek, -6)),
    ]);
  }, [shownMonth, shownWeek]);

  const bounds = useMemo(
    () => (summary ? { first: monthOf(summary.firstDay), last: monthOf(summary.today) } : null),
    [summary],
  );

  // Last 7 days ending today, as on Home.
  const lastWeek: ChartDay[] = today
    ? Array.from({ length: 7 }, (_, i) => {
        const date = addDays(today, i - 6);
        return { date, steps: state.days.get(date)?.steps ?? 0 };
      })
    : [];

  const streakChip = summary ? (
    <TourTarget id="history.streak">
      <StreakChip count={summary.streak.current} />
    </TourTarget>
  ) : undefined;

  if (!summary || !shownMonth || !shownWeek || !bounds || !today) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <AppHeader title={t('history.title')} />
        {state.status === 'error' ? (
          <ErrorState message={t('history.loadError')} onRetry={() => void historyActions.load()} />
        ) : (
          <HistorySkeleton style={styles.content} />
        )}
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppHeader title={t('history.title')} end={streakChip} />
      <ScrollView
        ref={tourScrollRef('history')}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: clearance + spacing.lg }]}
        refreshControl={
          <RefreshControl
            refreshing={state.refreshing}
            onRefresh={() => void historyActions.refresh()}
            colors={[colors.primary]}
            tintColor={colors.primary}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <TourTarget id="history.calendar">
          <MonthCalendar
            month={shownMonth}
            today={today}
            goals={summary.goals}
            days={state.days}
            canGoBack={compareMonths(shownMonth, bounds.first) > 0}
            canGoForward={compareMonths(shownMonth, bounds.last) < 0}
            onChangeMonth={(by) => setMonth(shiftMonth(shownMonth, by))}
            onPickDay={setOpenDay}
          />
        </TourTarget>

        <TourTarget id="history.chart">
          <WeekChart days={lastWeek} goal={summary.goals.steps} />
        </TourTarget>

        <BadgesSection onMessage={toast.show} />
      </ScrollView>

      <DaySheet
        date={openDay}
        day={openDay ? state.days.get(openDay) : undefined}
        goals={summary.goals}
        onClose={() => setOpenDay(null)}
      />
      <Toast
        message={toast.message}
        tone={toast.tone}
        id={toast.id}
        bottom={clearance}
        onHide={toast.hide}
      />
    </View>
  );
}

/** Flame and the current streak; opens the Streak screen. */
function StreakChip({ count }: { count: number }) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  return (
    <PressableScale
      onPress={() => router.push('/streak')}
      accessibilityRole="button"
      accessibilityLabel={t('home.a11y.streak', { count })}
      style={[styles.chip, { backgroundColor: dark ? '#3A2416' : palette.ember100 }]}
    >
      <Icon
        name="flame"
        size={20}
        strokeWidth={1.6}
        color={count > 0 ? palette.ember500 : colors.textMuted}
        fill={count > 0 ? palette.ember400 : 'none'}
      />
      <Text style={[styles.chipText, { color: dark ? palette.ember200 : palette.ember700 }]}>
        {count.toLocaleString(i18n.language)}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: spacing.sm, gap: ROW_GAP },
  chip: {
    height: 36,
    paddingStart: 8,
    paddingEnd: 12,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chipText: { fontSize: 14, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  emptyTitle: { fontSize: 16, fontWeight: typography.weight.bold, textAlign: 'center' },
  retry: {
    height: 48,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  retryText: { fontSize: 15, fontWeight: typography.weight.bold },
});
