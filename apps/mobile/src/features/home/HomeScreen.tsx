import { palette } from '@cgb/ui-tokens';
import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCoinBalance } from '../../shared/coins/coinBalance';
import { useDrawer } from '../../shared/navigation/DrawerContext';
import { useTabBarClearance } from '../../shared/navigation/TabBar';
import { useOnline } from '../../shared/network/connectivity';
import { offlineCache } from '../../shared/offlineCache';
import { preferences } from '../../shared/storage';
import { caloriesActions } from '../calories/data/caloriesStore';
import { waterActions } from '../water/data/waterStore';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Confetti } from '../../shared/ui/Confetti';
import { Bone, Skeleton } from '../../shared/ui/Skeleton';
import { openHealthConnect } from '../activity/healthConnect';
import { lastQatarDays } from '../activity/qatarDay';
import { useActivity } from '../activity/useActivity';
import { AnnouncementCard } from '../announcements/AnnouncementCard';
import { AnnouncementSheet } from '../announcements/AnnouncementSheet';
import { announcementsActions, useAnnouncements } from '../announcements/data/announcementsStore';
import { historyActions, useHistoryState } from '../history/data/historyStore';
import type { CurrentEmployee } from '../identity/currentEmployee';
import { profileActions, useProfileState } from '../profile/data/profileStore';
import { rankingsRepository } from '../rankings/data';
import { tourActions, tourScrollRef } from '../tour/tourStore';
import { WalletSheet } from '../wallet/WalletSheet';
import { initialsOf } from '../../shared/ui/avatar';
import { formatDay } from '../../shared/dates';
import { MetricTile, RankTile, StepsTile, StreakTile, type StreakDot } from './bento/BentoTiles';
import { FoodCard, WaterCard } from './bento/DailyCards';
import { HomeHeader } from './bento/HomeHeader';
import { ROW_GAP } from './bento/tileStyle';
import { WeekChart, type ChartDay } from './bento/WeekChart';
import { greetingKey } from './greeting';
import { NoticeCard } from './NoticeCard';
import { useCountUp } from './useCountUp';

const DEFAULT_DAILY_GOAL = 10_000;
const RANK_STALE_MS = 60_000;

/**
 * Home as a bento grid: a tall steps tile that fills toward the goal, streak and rank beside
 * it, today's metrics, water and food with quick + buttons, and the last 7 days.
 */
export function HomeScreen({ employee }: { employee: CurrentEmployee }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { health, days, today, sync, lastSync, refresh, connect } = useActivity(employee.id);
  const { profile } = useProfileState();
  const history = useHistoryState();
  const announcements = useAnnouncements();
  const pinned = announcements.items.find((a) => a.pinned && !a.dismissed);
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = announcements.items.find((a) => a.id === openId) ?? null;
  const [refreshing, setRefreshing] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const bottomClearance = useTabBarClearance();
  const insets = useSafeAreaInsets();
  const [scrollY] = useState(() => new Animated.Value(0));
  const scrimOpacity = scrollY.interpolate({
    inputRange: [0, 12],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  useEffect(() => {
    void profileActions.load();
    void historyActions.load();
    void announcementsActions.load();
  }, []);

  const hidden = profile?.settings.hideSteps ?? false;
  const people = useQuery({
    queryKey: ['home', 'myRank', employee.id],
    queryFn: () => rankingsRepository.listPeople('week', 'all'),
    staleTime: RANK_STALE_MS,
    enabled: profile !== null && !hidden,
  });
  const departments = useQuery({
    queryKey: ['home', 'departmentRank', employee.id],
    queryFn: () => rankingsRepository.listDepartments('week'),
    staleTime: RANK_STALE_MS,
  });

  // Never stack the announcement sheet over the open side drawer.
  const drawer = useDrawer();
  if (drawer.isOpen && openId) setOpenId(null);

  const openAnnouncement = (id: string) => {
    if (drawer.isOpen) return;
    setOpenId(id);
    void announcementsActions.markRead(id);
  };

  // First launch: once Home has its real layout, offer the guided tour (shown once).
  const homeReady = health !== 'checking' || today !== undefined;
  useFocusEffect(
    useCallback(() => {
      // Just signed up: fill in the profile first; the tour waits until they come back.
      if (preferences.get('completeProfile')) {
        preferences.remove('completeProfile');
        router.push('/profile/edit?welcome=1');
        return;
      }
      if (!homeReady) return;
      const timer = setTimeout(tourActions.offerOnce, 900);
      return () => clearTimeout(timer);
    }, [homeReady]),
  );

  const goal = profile?.settings.dailyGoal ?? DEFAULT_DAILY_GOAL;
  const steps = today?.steps ?? 0;
  const shownSteps = useCountUp(steps, 700);
  const reached = steps >= goal && steps > 0;
  const format = (value: number, digits = 0) =>
    value.toLocaleString(i18n.language, { maximumFractionDigits: digits });

  const lastSeven = useMemo(() => lastQatarDays(7), []);
  const todayDate = history.summary?.today ?? lastSeven[6]?.date ?? '';

  const chartDays: ChartDay[] = useMemo(() => {
    const byDate = new Map(days.map((d) => [d.date, d.steps]));
    return lastSeven.map((d) => ({ date: d.date, steps: byDate.get(d.date) ?? 0 }));
  }, [days, lastSeven]);

  // This week, Sunday to Saturday, from the server's last-7-days streak record.
  const streakWeek: StreakDot[] = useMemo(() => {
    const reachedOn = new Map(
      (history.summary?.streak.lastSevenDays ?? []).map((d) => [d.date, d.reached]),
    );
    const weekday = new Date(`${todayDate}T00:00:00Z`).getUTCDay();
    return Array.from({ length: 7 }, (_, i) => {
      const offset = i - weekday;
      const date = new Date(Date.parse(`${todayDate}T00:00:00Z`) + offset * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const letter = formatDay(date, i18n.language, { weekday: 'narrow' });
      if (offset > 0) return { letter, state: 'future' as const };
      if (offset === 0)
        return { letter, state: reached ? ('todayDone' as const) : ('today' as const) };
      return { letter, state: reachedOn.get(date) ? ('done' as const) : ('missed' as const) };
    });
  }, [history.summary, todayDate, reached, i18n.language]);

  const historySettled = history.status === 'ready' || history.status === 'error';
  const streak = history.summary ? history.summary.streak.current : historySettled ? 0 : null;
  const coins = useCoinBalance(history.summary ? history.summary.coinBalance : null);

  // Rank: null while loading, 0 when not ranked yet. With no network, the last rank seen.
  const online = useOnline();
  const [cachedRank] = useState(() =>
    offlineCache.read<{ rank: number; move: number | null }>('myRank'),
  );
  const [cachedDepartment] = useState(() =>
    offlineCache.read<{ name: string; rank: number }>('departmentRank'),
  );
  const me = people.data?.me ?? null;
  const rank = hidden
    ? null
    : people.isSuccess
      ? (me?.rank ?? 0)
      : (cachedRank?.rank ??
        profile?.stats.rank ??
        (people.isError || (!online && profile) ? 0 : null));
  const move = people.isSuccess ? (me?.move ?? null) : (cachedRank?.move ?? null);
  const liveDepartment = departments.data?.entries.find((d) => d.isMine) ?? null;
  const myDepartment = liveDepartment ?? (departments.isSuccess ? null : cachedDepartment);
  useEffect(() => {
    if (people.isSuccess)
      offlineCache.write('myRank', { rank: me?.rank ?? 0, move: me?.move ?? null });
  }, [people.isSuccess, me?.rank, me?.move]);
  useEffect(() => {
    if (liveDepartment)
      offlineCache.write('departmentRank', {
        name: liveDepartment.name,
        rank: liveDepartment.rank,
      });
  }, [liveDepartment]);

  // Back online: fetch everything again, including water and food.
  const wasOnline = useRef(online);
  useEffect(() => {
    if (online && !wasOnline.current) {
      void historyActions.load();
      void profileActions.load(true);
      void waterActions.load(true);
      void caloriesActions.load(true);
    }
    wasOnline.current = online;
  }, [online]);

  // A small burst the first time the goal is reached each day.
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (!reached || !todayDate || preferences.get('goalCelebrated') === todayDate) return;
    preferences.set('goalCelebrated', todayDate);
    const timer = setTimeout(() => setBurst((b) => b + 1), 500);
    return () => clearTimeout(timer);
  }, [reached, todayDate]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refresh(),
        announcementsActions.load(),
        historyActions.refresh(),
        profileActions.load(true),
        people.refetch(),
        departments.refetch(),
        waterActions.load(true),
        caloriesActions.load(true),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const firstName = employee.fullName.split(' ')[0] ?? employee.fullName;
  const loading = health === 'checking' && !today;
  const openToday = () => router.push('/today');

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Animated.ScrollView
        ref={tourScrollRef('home')}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: true,
        })}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, { paddingBottom: bottomClearance }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
            progressViewOffset={insets.top}
          />
        }
      >
        <HomeHeader
          greeting={t(greetingKey(new Date()))}
          name={firstName}
          coins={coins}
          offline={!online || sync === 'offline'}
          lastSync={lastSync}
          onCoins={() => setWalletOpen(true)}
        />

        <View style={styles.body}>
          {pinned && (
            <AnnouncementCard
              announcement={pinned}
              onOpen={() => openAnnouncement(pinned.id)}
              onHide={() => void announcementsActions.dismiss(pinned.id)}
            />
          )}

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
            <HomeSkeleton />
          ) : (
            <>
              <View style={styles.bento}>
                <StepsTile
                  steps={steps}
                  goal={goal}
                  shownSteps={shownSteps}
                  reached={reached}
                  onPress={openToday}
                />
                <View style={styles.bentoSide}>
                  <StreakTile
                    count={streak}
                    week={streakWeek}
                    onPress={() => router.push('/streak')}
                  />
                  <RankTile
                    initials={initialsOf(employee.fullName)}
                    rank={rank}
                    move={move}
                    hidden={hidden}
                    department={myDepartment?.name ?? employee.departmentName}
                    departmentRank={myDepartment?.rank ?? null}
                    onPress={() => router.navigate('/rankings')}
                  />
                </View>
              </View>

              <View style={styles.row}>
                <MetricTile
                  icon="route"
                  tint={colors.primary}
                  value={format((today?.distanceMeters ?? 0) / 1000, 1)}
                  unit={t('home.units.km')}
                  label={t('home.metrics.distance')}
                  onPress={openToday}
                />
                <MetricTile
                  icon="timer"
                  tint={palette.water500}
                  value={format(today?.activeMinutes ?? 0)}
                  unit={t('home.units.min')}
                  label={t('home.metrics.active')}
                  onPress={openToday}
                />
                <MetricTile
                  icon="zap"
                  tint={palette.ember500}
                  value={format(today?.caloriesKcal ?? 0)}
                  unit={t('home.units.kcal')}
                  label={t('home.metrics.burned')}
                  onPress={openToday}
                />
              </View>

              <View style={styles.row}>
                <WaterCard />
                <FoodCard />
              </View>

              <WeekChart days={chartDays} goal={goal} onPress={() => router.navigate('/history')} />
            </>
          )}
        </View>
      </Animated.ScrollView>

      <View pointerEvents="none" style={styles.confetti}>
        <Confetti
          burst={burst}
          originX={100}
          originY={insets.top + 180}
          colors={[palette.gold300, palette.gold500, palette.maroon300, palette.neutral0]}
        />
      </View>

      <AnnouncementSheet announcement={opened} onClose={() => setOpenId(null)} />
      <WalletSheet visible={walletOpen} source="all" onClose={() => setWalletOpen(false)} />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.scrim,
          { height: insets.top, backgroundColor: colors.background, opacity: scrimOpacity },
        ]}
      />
    </View>
  );
}

/** First open: the same tile shapes as bones, no spinners. */
function HomeSkeleton() {
  return (
    <Skeleton style={styles.skeleton}>
      <View style={styles.bento}>
        <Bone w="48%" h={258} r={26} />
        <View style={styles.bentoSide}>
          <Bone h={124} r={26} />
          <Bone h={124} r={26} />
        </View>
      </View>
      <View style={styles.row}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.flex}>
            <Bone h={72} r={20} />
          </View>
        ))}
      </View>
      <View style={styles.row}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.flex}>
            <Bone h={120} r={22} />
          </View>
        ))}
      </View>
      <Bone h={120} r={22} />
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  body: { paddingHorizontal: 16, gap: ROW_GAP },
  bento: { flexDirection: 'row', gap: ROW_GAP },
  bentoSide: { flex: 1, gap: ROW_GAP },
  row: { flexDirection: 'row', gap: ROW_GAP },
  flex: { flex: 1 },
  skeleton: { gap: ROW_GAP },
  scrim: { position: 'absolute', top: 0, start: 0, end: 0 },
  confetti: { ...StyleSheet.absoluteFill },
});
