import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../../shared/navigation/AppHeader';
import { useTabBarClearance } from '../../shared/navigation/TabBar';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { PressableScale } from '../../shared/ui/PressableScale';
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
import type { Badge, StreakMilestone } from './data/model';
import { ActivityChart } from './ui/ActivityChart';
import { BadgesSection } from './ui/BadgesSection';
import { BadgeSheet, DaySheet, StreakSheet } from './ui/HistorySheets';
import { MonthCalendar } from './ui/MonthCalendar';
import { StreakCard } from './ui/StreakCard';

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
  const [openBadge, setOpenBadge] = useState<Badge | null>(null);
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
      toast.show(t(`history.errors.${error}`));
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
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              {t('history.loadError')}
            </Text>
            <PressableScale
              onPress={() => void historyActions.load()}
              accessibilityRole="button"
              style={[styles.retry, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.retryText, { color: colors.onPrimary }]}>
                {t('common.retry')}
              </Text>
            </PressableScale>
          </View>
        ) : (
          <Skeleton />
        )}
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppHeader title={t('history.title')} />
      <ScrollView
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
        <StreakCard
          streak={summary.streak}
          coinBalance={summary.coinBalance}
          collecting={state.collecting !== null}
          onCollect={(m) => void collect(m)}
          onOpenDetails={() => setStreakOpen(true)}
          celebrate={celebrate}
        />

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

        <BadgesSection badges={summary.badges} onPick={setOpenBadge} />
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
      <BadgeSheet badge={openBadge} onClose={() => setOpenBadge(null)} />
      <Toast message={toast.message} id={toast.id} bottom={clearance} onHide={toast.hide} />
    </View>
  );
}

function Skeleton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.content} accessibilityLabel={t('common.loading')} accessible>
      {[260, 380, 300].map((height) => (
        <View
          key={height}
          style={[styles.block, { height, backgroundColor: colors.surfaceMuted }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.lg },
  block: { borderRadius: radius.xl, opacity: 0.6 },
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
