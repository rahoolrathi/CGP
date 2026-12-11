import { palette, typography } from '@cgb/ui-tokens';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { addDays, formatDay, monthOf } from '../../shared/dates';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { Bone, Skeleton } from '../../shared/ui/Skeleton';
import { openHealthConnect, readHourlySteps } from '../activity/healthConnect';
import { lastQatarDays } from '../activity/qatarDay';
import { useActivity } from '../activity/useActivity';
import { historyActions, useHistoryState } from '../history/data/historyStore';
import { useCurrentEmployee } from '../identity/currentEmployee';
import { profileActions, useProfileState } from '../profile/data/profileStore';
import { MetricTile } from '../home/bento/BentoTiles';
import {
  cardSurface,
  CARD_RADIUS,
  METRIC_RADIUS,
  ROW_GAP,
  TILE_RADIUS,
} from '../home/bento/tileStyle';
import { NoticeCard } from '../home/NoticeCard';
import { useCountUp } from '../home/useCountUp';
import { TourTarget } from '../tour/TourTarget';
import { tourScrollRef } from '../tour/tourStore';

const DEFAULT_DAILY_GOAL = 10_000;
/** The hourly chart runs 06:00 to 23:00. */
const FIRST_HOUR = 6;
const HOURS = 18;
const CHART_HEIGHT = 112;
const QATAR_OFFSET_MS = 3 * 3_600_000;

const qatarHour = () => new Date(Date.now() + QATAR_OFFSET_MS).getUTCHours();

/** How a typical office day's steps fall by hour (index 0 = midnight): commute, lunch, evening. */
const HOUR_WEIGHTS = [0, 0, 0, 0, 0, 0, 2, 6, 7, 4, 3, 3, 6, 7, 3, 3, 4, 7, 8, 6, 4, 3, 2, 1];

/**
 * Health Connect only has this phone's steps. When the day's saved total is higher (another
 * phone, or before a reinstall), the rest is spread over the hours so far in that pattern.
 */
function withSavedTotal(hours: number[] | null, total: number): number[] | null {
  if (!hours) return hours;
  const missing = total - hours.reduce((a, b) => a + b, 0);
  const now = qatarHour();
  const weights = HOUR_WEIGHTS.map((w, h) => (h <= now ? w : 0));
  const sum = weights.reduce((a, b) => a + b, 0);
  if (missing <= 0 || sum === 0) return hours;
  return hours.map((n, h) => n + Math.round((missing * (weights[h] ?? 0)) / sum));
}

/** Today's steps in detail: progress to the goal, steps by hour, metrics, and how it compares. */
export function TodayScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const employee = useCurrentEmployee();
  const { health, days, today, connect } = useActivity(employee.id);
  const { profile } = useProfileState();
  const history = useHistoryState();
  const [hourly, setHourly] = useState<number[] | null>(null);

  const todayDate = lastQatarDays(1)[0]?.date ?? '';
  useEffect(() => {
    void profileActions.load();
    void historyActions.load();
    if (todayDate) {
      void historyActions.ensureMonths([monthOf(todayDate), monthOf(addDays(todayDate, -7))]);
    }
  }, [todayDate]);

  // Read the hours again each time the screen comes back, alongside the daily totals.
  useFocusEffect(
    useCallback(() => {
      if (health !== 'ready') return;
      let live = true;
      const day = lastQatarDays(1)[0];
      if (day)
        readHourlySteps(day)
          .then((h) => live && setHourly(h))
          .catch(() => live && setHourly(Array.from({ length: 24 }, () => 0)));
      return () => {
        live = false;
      };
    }, [health]),
  );

  const goal = profile?.settings.dailyGoal ?? DEFAULT_DAILY_GOAL;
  const steps = today?.steps ?? 0;
  const shown = useCountUp(steps, 700);
  const reached = steps >= goal && steps > 0;
  const share = goal > 0 ? Math.min(1, steps / goal) : 0;
  const format = (n: number, digits = 0) =>
    n.toLocaleString(lang, { maximumFractionDigits: digits });

  // Yesterday and the 7 days before today: fresh phone totals first, then the server's record.
  const compare = useMemo(() => {
    const phone = new Map(days.map((d) => [d.date, d.steps]));
    const stepsOn = (date: string) => phone.get(date) ?? history.days.get(date)?.steps ?? null;
    const yesterday = stepsOn(addDays(todayDate, -1));
    const week = Array.from({ length: 7 }, (_, i) => stepsOn(addDays(todayDate, -(i + 1))));
    const known = week.filter((v): v is number => v !== null);
    const average = known.length
      ? Math.round(known.reduce((a, b) => a + b, 0) / known.length)
      : null;
    return { yesterday, average };
  }, [days, history.days, todayDate]);

  const loading = health === 'checking' && !today;
  const dark = scheme === 'dark';
  const card = cardSurface(colors, scheme);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={t('today.title')}
        end={
          todayDate ? (
            <Text style={[styles.date, { color: colors.textMuted }]} numberOfLines={1}>
              {formatDay(todayDate, lang, { weekday: 'short', day: 'numeric', month: 'short' })}
            </Text>
          ) : undefined
        }
      />
      <ScrollView
        ref={tourScrollRef('today')}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {health !== 'ready' && health !== 'checking' && (
          <NoticeCard
            title={t(`home.health.${health}.title`)}
            body={t(`home.health.${health}.body`)}
            action={t(`home.health.${health}.action`)}
            onPress={() =>
              health === 'needsPermission' ? void connect() : openHealthConnect(health)
            }
          />
        )}

        {loading ? (
          <TodaySkeleton />
        ) : (
          <>
            <TourTarget id="today.hero">
              <View
                style={[styles.hero, card]}
                accessible
                accessibilityLabel={t('home.a11y.steps', {
                  steps: format(steps),
                  goal: format(goal),
                })}
              >
                <View style={styles.heroRow}>
                  <Icon name="footprints" size={22} color={colors.primary} />
                  <Text
                    style={[
                      styles.steps,
                      {
                        color: reached
                          ? dark
                            ? palette.gold300
                            : palette.gold700
                          : colors.textPrimary,
                      },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {format(shown)}
                  </Text>
                  <Text
                    style={[styles.goal, { color: colors.textMuted }]}
                  >{`/ ${format(goal)}`}</Text>
                </View>
                <View style={[styles.bar, { backgroundColor: colors.primarySoft }]}>
                  {share > 0 && (
                    <View style={[styles.barFill, { width: `${share * 100}%` }]}>
                      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 1">
                        <Defs>
                          <LinearGradient id="todayBar" x1="0" y1="0" x2="1" y2="0">
                            <Stop
                              offset="0"
                              stopColor={reached ? palette.gold500 : palette.maroon400}
                            />
                            <Stop
                              offset="1"
                              stopColor={reached ? palette.gold300 : palette.maroon500}
                            />
                          </LinearGradient>
                        </Defs>
                        <Rect width="10" height="1" fill="url(#todayBar)" />
                      </Svg>
                    </View>
                  )}
                </View>
                <View style={styles.statusRow}>
                  {reached ? (
                    <>
                      <View style={styles.check}>
                        <Icon name="check" size={12} color={palette.maroon900} strokeWidth={3.4} />
                      </View>
                      <Text
                        style={[styles.status, { color: dark ? palette.gold300 : palette.gold700 }]}
                      >
                        {`+${format(steps - goal)}`}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Icon name="flag" size={16} color={colors.textMuted} />
                      <Text style={[styles.status, { color: colors.textMuted }]}>
                        {t('today.toGo', { count: goal - steps, value: format(goal - steps) })}
                      </Text>
                    </>
                  )}
                </View>
              </View>
            </TourTarget>

            <TourTarget id="today.hours">
              <HourlyChart hours={withSavedTotal(hourly, steps)} />
            </TourTarget>

            <View style={styles.row}>
              <MetricTile
                icon="route"
                tint={colors.primary}
                value={format((today?.distanceMeters ?? 0) / 1000, 1)}
                unit={t('home.units.km')}
                label={t('home.metrics.distance')}
              />
              <MetricTile
                icon="timer"
                tint={palette.water500}
                value={format(today?.activeMinutes ?? 0)}
                unit={t('home.units.min')}
                label={t('home.metrics.active')}
              />
              <MetricTile
                icon="zap"
                tint={palette.ember500}
                value={format(today?.caloriesKcal ?? 0)}
                unit={t('home.units.kcal')}
                label={t('home.metrics.burned')}
              />
            </View>

            <View style={styles.row}>
              {(
                [
                  ['today.yesterday', compare.yesterday],
                  ['today.weekAverage', compare.average],
                ] as const
              ).map(([key, value]) => (
                <View
                  key={key}
                  style={[styles.compare, card]}
                  accessible
                  accessibilityLabel={`${t(key)}: ${value === null ? '—' : format(value)}`}
                >
                  <Text
                    style={[styles.compareLabel, { color: colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {t(key)}
                  </Text>
                  <Text style={[styles.compareValue, { color: colors.textPrimary }]}>
                    {value === null ? '—' : format(value)}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** Steps per hour from 06:00: past hours in brand, the current hour gold, the rest as stubs. */
function HourlyChart({ hours }: { hours: number[] | null }) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const now = qatarHour();
  const values = Array.from({ length: HOURS }, (_, i) => hours?.[FIRST_HOUR + i] ?? 0);
  const max = Math.max(1, ...values);
  return (
    <View
      style={[styles.chart, cardSurface(colors, scheme)]}
      accessible
      accessibilityLabel={t('today.byHour')}
    >
      {hours === null ? (
        <Skeleton>
          <Bone h={CHART_HEIGHT + 20} r={12} />
        </Skeleton>
      ) : (
        <>
          <View style={styles.bars}>
            {values.map((v, i) => {
              const hour = FIRST_HOUR + i;
              const stub = hour > now || v === 0;
              return (
                <View key={hour} style={styles.barSlot}>
                  <View
                    style={{
                      height: stub ? 4 : Math.max(8, Math.round((v / max) * CHART_HEIGHT)),
                      borderRadius: 4,
                      backgroundColor: stub
                        ? colors.track
                        : hour === now
                          ? palette.gold500
                          : colors.primary,
                    }}
                  />
                </View>
              );
            })}
          </View>
          <View style={styles.labels}>
            {values.map((_, i) => (
              <Text
                key={i}
                style={[styles.hourLabel, { color: colors.textMuted }]}
                numberOfLines={1}
              >
                {i % 6 === 0 ? (FIRST_HOUR + i).toLocaleString(i18n.language) : ''}
              </Text>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

function TodaySkeleton() {
  return (
    <Skeleton style={styles.skeleton}>
      <Bone h={150} r={TILE_RADIUS} />
      <Bone h={CHART_HEIGHT + 48} r={CARD_RADIUS} />
      <View style={styles.row}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.flex}>
            <Bone h={72} r={METRIC_RADIUS} />
          </View>
        ))}
      </View>
      <View style={styles.row}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.flex}>
            <Bone h={68} r={METRIC_RADIUS} />
          </View>
        ))}
      </View>
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8, gap: ROW_GAP },
  date: { fontSize: 13, fontWeight: typography.weight.medium },
  hero: { borderRadius: TILE_RADIUS, padding: 20, gap: 14 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  steps: {
    flexShrink: 1,
    fontSize: 48,
    lineHeight: 52,
    letterSpacing: -1.6,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
  },
  goal: { fontSize: 15, alignSelf: 'flex-end', marginBottom: 8 },
  bar: { height: 10, borderRadius: 5, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5, overflow: 'hidden' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  status: {
    fontSize: 14,
    fontWeight: typography.weight.semibold,
    fontVariant: ['tabular-nums'],
  },
  check: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: palette.gold500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chart: { borderRadius: CARD_RADIUS, paddingVertical: 14, paddingHorizontal: 16 },
  bars: { height: CHART_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  barSlot: { flex: 1 },
  labels: { flexDirection: 'row', gap: 4, marginTop: 6 },
  hourLabel: {
    flex: 1,
    fontSize: 11,
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
    overflow: 'visible',
  },
  row: { flexDirection: 'row', gap: ROW_GAP },
  compare: {
    flex: 1,
    borderRadius: METRIC_RADIUS,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 4,
  },
  compareLabel: { fontSize: 12, textAlign: 'left' },
  compareValue: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: typography.weight.bold,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  skeleton: { gap: ROW_GAP },
  flex: { flex: 1 },
});
