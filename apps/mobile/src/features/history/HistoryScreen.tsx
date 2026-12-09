import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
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
import type { StreakMilestone } from './data/model';
import { ActivityChart } from './ui/ActivityChart';
import { BadgesSection } from './ui/BadgesSection';
import { DaySheet, StreakSheet } from './ui/HistorySheets';
import { MonthCalendar } from './ui/MonthCalendar';
import { StreakCard } from './ui/StreakCard';
import { HistorySkeleton } from './ui/HistorySkeleton';
import { ErrorState } from '../../shared/ui/ErrorState';
import { TourTarget } from '../tour/TourTarget';
import { tourScrollRef } from '../tour/tourStore';

/**
 * History: streak and coin unlocks, a month calendar of day rings, an activity chart
 * and badges. Reads everything through the history store, so the data source can change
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
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [streakOpen, setStreakOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(0);

  useEffect(() => {
    void historyActions.load();
  }, []);

  const today = summary?.today ?? null;
  const shownMonth = month ?? (today ? monthOf(today) : null);
  const shownWeek = weekStart ?? (today ? startOfWeek(today) : null);

  useEffect(() => {
    if (!shownMonth || !shownWeek) return;
    void historyActions.ensureMonths([
      shownMonth,
      monthOf(shownWeek),
      monthOf(addDays(shownWeek, 6)),
    ]);
  }, [shownMonth, shownWeek]);

  const bounds = useMemo(
    () => (summary ? { first: monthOf(summary.firstDay), last: monthOf(summary.today) } : null),
    [summary],
  );

  const collect = async (milestone: StreakMilestone) => {
    const error = await historyActions.collect(milestone.days);
    if (error) {
      toast.show(t(`history.errors.${error}`), 'error');
      return;
    }
    setCelebrate((n) => n + 1);
    toast.show(t('history.coins.unlockedToast', { count: milestone.reward }));
  };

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
      <AppHeader title={t('history.title')} />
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
        <TourTarget id="history.streak">
          <StreakCard
            streak={summary.streak}
            coinBalance={summary.coinBalance}
            collecting={state.collecting !== null}
            onCollect={(m) => void collect(m)}
            onOpenDetails={() => setStreakOpen(true)}
            celebrate={celebrate}
          />
        </TourTarget>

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
          <ActivityChart
            today={today}
            firstDay={summary.firstDay}
            goals={summary.goals}
            days={state.days}
            month={shownMonth}
            weekStart={shownWeek}
            onChangeWeek={(by) => setWeekStart(addDays(shownWeek, by * 7))}
            onOpenDay={setOpenDay}
          />
        </TourTarget>

        <BadgesSection onMessage={toast.show} />
      </ScrollView>

      <DaySheet
        date={openDay}
        day={openDay ? state.days.get(openDay) : undefined}
        goals={summary.goals}
        onClose={() => setOpenDay(null)}
      />
      <StreakSheet
        visible={streakOpen}
        streak={summary.streak}
        onClose={() => setStreakOpen(false)}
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

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.lg },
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
