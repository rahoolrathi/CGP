import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { preferences } from '../../shared/storage';
import { useTranslation } from 'react-i18next';
import { Animated, RefreshControl, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openHealthConnect } from '../activity/healthConnect';
import { lastQatarDays } from '../activity/qatarDay';
import { useActivity } from '../activity/useActivity';
import type { CurrentEmployee } from '../identity/currentEmployee';
import { useTabBarClearance } from '../../shared/navigation/TabBar';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { BannerCarousel, type Banner } from './BannerCarousel';
import { greetingKey } from './greeting';
import { HomeHero } from './HomeHero';
import { NoticeCard } from './NoticeCard';
import { StatPill } from './StatPill';
import { useCountUp } from './useCountUp';
import { WeekBars, type WeekDay } from './WeekBars';
import { profileActions, useProfileState } from '../profile/data/profileStore';
import { CaloriesTile } from '../calories/CaloriesTile';
import { WaterTile } from '../water/WaterTile';
import { tourActions, tourScrollRef } from '../tour/tourStore';
import { Bone, Skeleton } from '../../shared/ui/Skeleton';
import { AnnouncementCard } from '../announcements/AnnouncementCard';
import { AnnouncementSheet } from '../announcements/AnnouncementSheet';
import { announcementsActions, useAnnouncements } from '../announcements/data/announcementsStore';
import { useDrawer } from '../../shared/navigation/DrawerContext';
import { formatInQatar } from '../../shared/dates';

const DEFAULT_DAILY_GOAL = 10_000;

function moodKey(percent: number) {
  if (percent >= 100) return 'home.mood.done';
  if (percent >= 70) return 'home.mood.almost';
  if (percent > 0) return 'home.mood.keepGoing';
  return 'home.mood.start';
}

/** Re-renders every 30 seconds so the clock in the header stays current. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function HomeScreen({ employee }: { employee: CurrentEmployee }) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const { health, days, today, refresh, connect } = useActivity(employee.id);
  const { profile } = useProfileState();
  // null while the profile loads: the tile shows a placeholder, never a dash.
  const rank = !profile
    ? null
    : profile.settings.hideSteps
      ? t('home.pill.rankHidden')
      : profile.stats.rank !== null
        ? `#${profile.stats.rank.toLocaleString(i18n.language)}`
        : t('home.pill.walkToRank');
  const [refreshing, setRefreshing] = useState(false);
  const announcements = useAnnouncements();
  const pinned = announcements.items.find((a) => a.pinned && !a.dismissed);
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = announcements.items.find((a) => a.id === openId) ?? null;
  const now = useNow();
  const bottomClearance = useTabBarClearance();
  const insets = useSafeAreaInsets();
  const [scrollY] = useState(() => new Animated.Value(0));
  // Fades in a solid strip behind the status bar once content scrolls under it.
  const scrimOpacity = scrollY.interpolate({
    inputRange: [0, 48],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const format = (value: number, digits = 0) =>
    value.toLocaleString(i18n.language, { maximumFractionDigits: digits });

  useEffect(() => {
    void profileActions.load();
    void announcementsActions.load();
  }, []);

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
  const shownSteps = useCountUp(steps);
  const percent = Math.floor((steps / goal) * 100);

  const week: WeekDay[] = useMemo(
    () => (days.length > 0 ? days : lastQatarDays(7).map((day) => ({ date: day.date, steps: 0 }))),
    [days],
  );

  const firstName = employee.fullName.split(' ')[0] ?? employee.fullName;
  const dateTime = formatInQatar(now, i18n.language, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

  const banners: Banner[] = [
    {
      key: 'goal',
      title: t('home.banners.goal.title'),
      body: t('home.banners.goal.body', { goal: format(goal) }),
      icon: 'footprints',
      colors: [palette.maroon400, palette.maroon700],
    },
    {
      key: 'challenges',
      title: t('home.banners.challenges.title'),
      body: t('home.banners.challenges.body'),
      action: t('home.banners.challenges.action'),
      icon: 'flag',
      colors: [palette.gold500, palette.gold700],
      onPress: () => router.navigate('/challenges'),
    },
    {
      key: 'water',
      title: t('home.banners.water.title'),
      body: t('home.banners.water.body'),
      action: t('home.banners.water.action'),
      icon: 'droplet',
      colors: [palette.water500, palette.water700],
      onPress: () => router.push('/water'),
    },
    {
      key: 'kudos',
      title: t('home.banners.kudos.title'),
      body: t('home.banners.kudos.body'),
      action: t('home.banners.kudos.action'),
      icon: 'heart',
      colors: [palette.maroon700, palette.maroon900],
      onPress: () => router.navigate('/kudos'),
    },
    {
      key: 'badges',
      title: t('home.banners.badges.title'),
      body: t('home.banners.badges.body'),
      action: t('home.banners.badges.action'),
      icon: 'award',
      colors: [palette.maroon400, palette.maroon500],
      onPress: () => router.push('/badges'),
    },
  ];

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refresh(), announcementsActions.load()]);
    } finally {
      setRefreshing(false);
    }
  };

  const cardStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: scheme === 'dark' ? StyleSheet.hairlineWidth : 0,
    boxShadow: scheme === 'dark' ? undefined : '0 6px 24px rgba(94, 14, 38, 0.08)',
  };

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
          />
        }
      >
        <HomeHero
          hi={t('home.hi', { name: firstName })}
          greeting={t(greetingKey(now))}
          department={employee.departmentName}
          dateTime={dateTime}
          highlight={`${format((today?.distanceMeters ?? 0) / 1000, 1)} ${t('home.units.km')}`}
          highlightCaption={t('home.walkedToday')}
          mood={t(moodKey(percent))}
        >
          <StatPill
            steps={format(shownSteps)}
            stepsLabel={t('home.pill.steps')}
            rank={rank}
            rankLabel={t('home.pill.ranking')}
            onRankPress={() => router.navigate('/rankings')}
            onStepsPress={() => router.navigate('/history')}
            onRingPress={() => router.navigate('/history')}
            progress={steps / goal}
            reached={steps >= goal}
            percent={`${format(Math.min(percent, 100))}%`}
            percentCaption={t('home.pill.ofGoal')}
            ringLabel={t('home.ringLabel', { steps: format(steps), goal: format(goal) })}
          />
        </HomeHero>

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

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.primary }]}>
            {t('home.todayTitle')}
          </Text>
        </View>

        {health === 'checking' && !today ? (
          <Skeleton style={styles.tiles}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.tile, cardStyle]}>
                <Bone w={34} h={34} r={10} />
                <Bone w="70%" h={20} style={styles.skGap} />
                <Bone w="50%" h={10} />
              </View>
            ))}
          </Skeleton>
        ) : (
          <View style={styles.tiles}>
            <Tile
              icon="timer"
              value={format(today?.activeMinutes ?? 0)}
              unit={t('home.units.min')}
              label={t('home.metrics.active')}
              style={cardStyle}
            />
            <CaloriesTile style={cardStyle} />
            <WaterTile style={cardStyle} />
          </View>
        )}

        <BannerCarousel banners={banners} />

        {health === 'checking' && !today ? (
          <Skeleton style={[styles.card, cardStyle, styles.skWeek]}>
            {[0.5, 0.8, 0.4, 0.9, 0.6, 0.3, 0.7].map((v, i) => (
              <Bone key={i} w={22} h={Math.round(110 * v)} r={8} />
            ))}
          </Skeleton>
        ) : (
          <View style={[styles.card, cardStyle]}>
            <WeekBars days={week} goal={goal} />
          </View>
        )}
      </Animated.ScrollView>
      <AnnouncementSheet announcement={opened} onClose={() => setOpenId(null)} />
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

function Tile({
  icon,
  value,
  unit,
  label,
  style,
}: {
  icon: IconName;
  value: string;
  unit: string;
  label: string;
  style: ViewStyle;
}) {
  const { colors, scheme } = useTheme();

  return (
    <View style={[styles.tile, style]} accessible accessibilityLabel={`${label}: ${value} ${unit}`}>
      <View
        style={[
          styles.tileIcon,
          { backgroundColor: scheme === 'dark' ? colors.surfaceMuted : colors.primaryMuted },
        ]}
      >
        <Icon name={icon} color={colors.primary} size={18} />
      </View>
      <View style={styles.tileValueRow}>
        <Text style={[styles.tileValue, { color: colors.textPrimary }]} numberOfLines={1}>
          {value}
        </Text>
        {unit !== '' && (
          <Text style={[styles.tileUnit, { color: colors.textSecondary }]}>{unit}</Text>
        )}
      </View>
      <Text style={[styles.tileLabel, { color: colors.textSecondary }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    marginBottom: -spacing.sm,
  },
  sectionTitle: { fontSize: 24, fontWeight: typography.weight.bold, textAlign: 'left' },
  tiles: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg },
  tile: {
    flex: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  tileIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  tileValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  tileValue: {
    fontSize: 20,
    fontWeight: typography.weight.bold,
    fontVariant: ['tabular-nums'],
  },
  tileUnit: { fontSize: 12 },
  tileLabel: { fontSize: 12, textAlign: 'left' },
  card: { marginHorizontal: spacing.lg, borderRadius: radius.xl, padding: spacing.xl },
  skGap: { marginTop: spacing.sm },
  skWeek: {
    height: 170,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
});
