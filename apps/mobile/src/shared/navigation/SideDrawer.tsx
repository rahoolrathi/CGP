import { minTouchTarget, palette, radius, spacing, typography } from '@cgb/ui-tokens';
import Constants from 'expo-constants';
import { router, usePathname, type Href } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  BackHandler,
  Easing,
  I18nManager,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { historyActions, useHistoryState } from '../../features/history/data/historyStore';
import { useCurrentEmployee } from '../../features/identity/currentEmployee';
import { useUnreadCount } from '../../features/notifications/data/notificationsStore';
import { completion } from '../../features/profile/data';
import { profileActions, useProfileState } from '../../features/profile/data/profileStore';
import { SignOutConfirm } from '../../features/profile/ui/AccountSheets';
import { BottomSheet } from '../ui/BottomSheet';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { useReduceMotion } from '../useReduceMotion';
import { useDrawer } from './DrawerContext';
import { featureIcons } from './features';
import { useCoinBalance } from '../coins/coinBalance';
import { Bone, Skeleton } from '../ui/Skeleton';

interface MenuItem {
  key: string;
  icon: IconName;
  label: string;
  href: Href & string;
  count?: number;
}

export function initialsOf(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** Slide-in side menu. Opens from the start edge (left in English, right in Arabic). */
export function SideDrawer() {
  const { t, i18n } = useTranslation();
  const { isOpen, close } = useDrawer();
  const pathname = usePathname();
  const unread = useUnreadCount();
  const { profile } = useProfileState();
  const history = useHistoryState();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const employee = useCurrentEmployee();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { colors, scheme } = useTheme();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const compact = screenHeight < 740;
  const width = Math.min(screenWidth * 0.84, 360);
  const direction = I18nManager.isRTL ? 1 : -1;

  const [progress] = useState(() => new Animated.Value(0));

  // Fresh numbers each time the menu opens; both stores cache, so this is cheap.
  useEffect(() => {
    if (!isOpen) return;
    void profileActions.load();
    void historyActions.load();
  }, [isOpen]);

  const percent = profile ? Math.round(completion(profile.details).share * 100) : 0;
  const summary = history.summary;
  // A brand-new account has no history yet: once loading has finished, that is 0, not "—".
  const settled = history.status === 'ready' || history.status === 'error';
  const todaySteps = summary ? (history.days.get(summary.today)?.steps ?? 0) : settled ? 0 : null;
  const streak = summary ? summary.streak.current : settled ? 0 : null;
  // The shared balance is known as soon as any screen loaded it, even before History has.
  const coins = useCoinBalance(summary ? summary.coinBalance : null);
  const [mounted, setMounted] = useState(false);
  // Mount as soon as it opens; unmount only after the closing slide has finished.
  if (isOpen && !mounted) setMounted(true);

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: isOpen ? 1 : 0,
      duration: reduceMotion ? 0 : isOpen ? 280 : 220,
      easing: isOpen ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !isOpen) setMounted(false);
    });
    return () => animation.stop();
  }, [isOpen, progress, reduceMotion]);

  useEffect(() => {
    if (!isOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [isOpen, close]);

  // The menu header is dark maroon, so the status bar icons turn light while it is open.
  useEffect(() => {
    setStatusBarStyle(isOpen || scheme === 'dark' ? 'light' : 'dark', true);
  }, [isOpen, scheme]);

  // Swipe toward the edge to close.
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) && g.dx * direction > 0,
        onPanResponderMove: (_, g) => {
          const dragged = Math.max(0, (g.dx * direction) / width);
          progress.setValue(1 - Math.min(dragged, 1));
        },
        onPanResponderRelease: (_, g) => {
          const dragged = (g.dx * direction) / width;
          if (dragged > 0.3 || g.vx * direction > 0.6) {
            close();
          } else {
            Animated.spring(progress, { toValue: 1, useNativeDriver: true, bounciness: 4 }).start();
          }
        },
      }),
    [direction, width, progress, close],
  );

  if (!mounted) return null;

  const items: MenuItem[] = [
    { key: 'badges', icon: featureIcons.badges, label: t('features.badges'), href: '/badges' },
    { key: 'water', icon: 'droplet', label: t('water.title'), href: '/water' },
    { key: 'calories', icon: 'flame', label: t('calories.title'), href: '/calories' },
    {
      key: 'challenges',
      icon: featureIcons.challenges,
      label: t('features.challenges'),
      href: '/challenges',
    },
    { key: 'kudos', icon: featureIcons.kudos, label: t('features.kudos'), href: '/kudos' },
    {
      key: 'notifications',
      icon: featureIcons.notifications,
      label: t('features.notifications'),
      href: '/notifications',
      count: unread,
    },
  ];
  const more: MenuItem[] = [
    { key: 'settings', icon: 'settings', label: t('settings.title'), href: '/settings' },
    { key: 'help', icon: featureIcons.help, label: t('features.help'), href: '/help' },
    { key: 'about', icon: featureIcons.about, label: t('features.about'), href: '/about' },
  ];

  const go = (href: Href) => {
    close();
    router.navigate(href);
  };

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [direction * width, 0],
  });
  const backdropOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const format = (n: number) => n.toLocaleString(i18n.language);
  const dark = scheme === 'dark';

  const renderItem = (item: MenuItem, tone: Tone | null) => {
    const active = pathname === item.href;
    const tile = active
      ? { bg: colors.primary, ink: colors.onPrimary }
      : tone
        ? dark
          ? { bg: colors.surfaceMuted, ink: tone.darkInk }
          : { bg: tone.bg, ink: tone.ink }
        : null;
    return (
      <Pressable
        key={item.key}
        onPress={() => go(item.href)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel={
          item.count
            ? `${item.label}, ${t('notifications.unreadCount', { count: item.count })}`
            : item.label
        }
        style={({ pressed }) => [
          styles.item,
          { minHeight: compact ? 46 : 52 },
          active && { backgroundColor: dark ? colors.surfaceMuted : '#FBF5F7' },
          pressed && { backgroundColor: colors.surfaceMuted },
        ]}
      >
        {tile ? (
          <View style={[styles.itemTile, { backgroundColor: tile.bg }]}>
            <Icon name={item.icon} color={tile.ink} size={19} strokeWidth={2.1} />
          </View>
        ) : (
          <View style={styles.itemPlain}>
            <Icon name={item.icon} color={colors.textSecondary} size={21} strokeWidth={1.9} />
          </View>
        )}
        <Text
          style={[
            styles.itemLabel,
            { color: active ? colors.primary : colors.textPrimary },
            active && styles.itemLabelActive,
          ]}
          numberOfLines={1}
        >
          {item.label}
        </Text>
        {item.count ? (
          <View style={[styles.count, { backgroundColor: colors.primary }]}>
            <Text style={[styles.countText, { color: colors.onPrimary }]}>
              {format(item.count)}
            </Text>
          </View>
        ) : null}
      </Pressable>
    );
  };

  const stats: { icon: IconName; ink: string; value: string | null; label: string }[] = [
    {
      icon: 'footprints',
      ink: palette.neutral0,
      value: todaySteps === null ? null : format(todaySteps),
      label: t('drawer.steps'),
    },
    {
      icon: 'flame',
      ink: '#FDBA74',
      value: streak === null ? null : format(streak),
      label: t('drawer.streak'),
    },
    {
      icon: 'coins',
      ink: palette.gold300,
      value: coins === null ? null : format(coins),
      label: t('drawer.coins'),
    },
  ];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={isOpen ? 'auto' : 'none'}>
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: backdropOpacity }]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={t('drawer.close')}
        />
      </Animated.View>

      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.panel,
          { width, backgroundColor: colors.surface, transform: [{ translateX }] },
        ]}
        accessibilityViewIsModal
      >
        <View
          style={[styles.header, { paddingTop: insets.top + (compact ? spacing.md : spacing.lg) }]}
        >
          <Svg
            style={StyleSheet.absoluteFill}
            preserveAspectRatio="xMidYMid slice"
            viewBox="0 0 320 240"
          >
            <Defs>
              <RadialGradient id="drawerHead" cx="0" cy="0" r="1.3">
                <Stop offset="0" stopColor="#B3294F" />
                <Stop offset="0.5" stopColor={palette.maroon500} />
                <Stop offset="1" stopColor="#4A0A1D" />
              </RadialGradient>
            </Defs>
            <Rect width="320" height="240" fill="url(#drawerHead)" />
            <Circle cx="295" cy="20" r="90" fill={palette.gold300} opacity={0.07} />
          </Svg>

          <Pressable
            onPress={() => go('/profile')}
            accessibilityRole="button"
            accessibilityLabel={`${employee.fullName}, ${t('drawer.profileA11y', { percent })}`}
            style={({ pressed }) => [styles.profile, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.avatarWrap}>
              <Svg width={AVATAR} height={AVATAR} style={StyleSheet.absoluteFill}>
                <Circle
                  cx={AVATAR / 2}
                  cy={AVATAR / 2}
                  r={AVATAR_R}
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth={3}
                  fill="none"
                />
                <Circle
                  cx={AVATAR / 2}
                  cy={AVATAR / 2}
                  r={AVATAR_R}
                  stroke={palette.gold300}
                  strokeWidth={3}
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={`${(AVATAR_LENGTH * percent) / 100} ${AVATAR_LENGTH}`}
                  transform={`rotate(-90 ${AVATAR / 2} ${AVATAR / 2})`}
                />
              </Svg>
              <View style={styles.avatar}>
                <Text style={styles.initials}>{initialsOf(employee.fullName)}</Text>
              </View>
            </View>
            <View style={styles.profileText}>
              <View style={styles.nameBar}>
                <View style={[styles.nameFill, { width: `${percent}%` }]} />
                <Text style={styles.name} numberOfLines={1}>
                  {employee.fullName}
                </Text>
                <Text style={styles.namePercent}>{`${format(percent)}%`}</Text>
              </View>
              <Text style={styles.meta} numberOfLines={1}>
                {`${employee.departmentName} · ${employee.employeeId}`}
              </Text>
            </View>
          </Pressable>

          <View style={[styles.stats, compact && styles.statsCompact]}>
            {stats.map((s) => (
              <View
                key={s.label}
                style={[styles.stat, compact && styles.statCompact]}
                accessible
                accessibilityLabel={s.value === null ? s.label : `${s.label}: ${s.value}`}
              >
                <View style={styles.statValueRow}>
                  <Icon name={s.icon} color={s.ink} size={14} strokeWidth={2.4} />
                  {s.value === null ? (
                    <Skeleton>
                      <Bone w={30} h={14} r={7} onDark />
                    </Skeleton>
                  ) : (
                    <Text style={styles.statValue}>{s.value}</Text>
                  )}
                </View>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Scrolls on small screens and large text, so the footer is never pushed off. */}
        <ScrollView
          style={styles.spacer}
          contentContainerStyle={styles.scrollBody}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={[styles.list, compact && styles.listCompact]}>
            {items.map((item) => renderItem(item, TONES[item.key] ?? null))}
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.list}>{more.map((item) => renderItem(item, null))}</View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          <PressableScale
            onPress={() => setSignOutOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('profile.signOut')}
            style={[
              styles.signOut,
              { minHeight: compact ? 46 : 52, backgroundColor: colors.primaryMuted },
            ]}
          >
            <Icon
              name="logout"
              color={scheme === 'dark' ? colors.textPrimary : colors.primary}
              size={19}
              strokeWidth={2.3}
            />
            <Text
              style={[
                styles.signOutLabel,
                { color: scheme === 'dark' ? colors.textPrimary : colors.primary },
              ]}
            >
              {t('profile.signOut')}
            </Text>
          </PressableScale>
          <Text style={[styles.version, { color: colors.textSecondary }]}>
            {`${t('app.name')} · ${t('drawer.version', { version: Constants.expoConfig?.version ?? '' })}`}
          </Text>
        </View>
      </Animated.View>

      <BottomSheet visible={signOutOpen} onClose={() => setSignOutOpen(false)}>
        <SignOutConfirm onCancel={() => setSignOutOpen(false)} />
      </BottomSheet>
    </View>
  );
}

interface Tone {
  bg: string;
  ink: string;
  darkInk: string;
}

/** Each main item keeps its own colour, matching its screen. */
const TONES: Record<string, Tone> = {
  badges: { bg: palette.gold100, ink: palette.gold700, darkInk: palette.gold300 },
  water: { bg: palette.water100, ink: palette.water500, darkInk: palette.water300 },
  calories: { bg: palette.ember100, ink: palette.ember500, darkInk: palette.ember400 },
  challenges: { bg: palette.maroon100, ink: palette.maroon500, darkInk: palette.maroon300 },
  kudos: { bg: '#FDEBEF', ink: '#C2416A', darkInk: '#F3A6BC' },
  notifications: { bg: palette.neutral100, ink: palette.neutral700, darkInk: palette.neutral300 },
};

const AVATAR = 62;
const AVATAR_R = (AVATAR - 3) / 2 - 0.5;
const AVATAR_LENGTH = 2 * Math.PI * AVATAR_R;

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(20, 6, 11, 0.5)' },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    overflow: 'hidden',
    borderTopEndRadius: radius.xl,
    borderBottomEndRadius: radius.xl,
    boxShadow: '12px 0 40px rgba(0,0,0,0.18)',
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomEndRadius: 26,
    overflow: 'hidden',
  },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: minTouchTarget },
  avatarWrap: { width: AVATAR, height: AVATAR, alignItems: 'center', justifyContent: 'center' },
  avatar: {
    width: AVATAR - 12,
    height: AVATAR - 12,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { color: palette.neutral0, fontSize: 18, fontWeight: typography.weight.heavy },
  profileText: { flex: 1, minWidth: 0, gap: 5 },
  nameBar: {
    height: 32,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  nameFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    backgroundColor: 'rgba(241,213,138,0.34)',
  },
  name: {
    flex: 1,
    color: palette.neutral0,
    fontSize: 16,
    fontWeight: typography.weight.heavy,
    textAlign: 'left',
  },
  namePercent: { color: palette.gold300, fontSize: 12, fontWeight: typography.weight.heavy },
  meta: {
    color: palette.neutral0,
    opacity: 0.78,
    fontSize: 12,
    fontWeight: typography.weight.semibold,
    paddingHorizontal: 2,
    textAlign: 'left',
  },
  stats: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  statsCompact: { marginTop: spacing.md },
  stat: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  statCompact: { height: 44 },
  statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statValue: {
    color: palette.neutral0,
    fontSize: 15,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    color: palette.neutral0,
    opacity: 0.7,
    fontSize: 11,
    fontWeight: typography.weight.semibold,
  },
  list: { paddingHorizontal: spacing.md, gap: 2 },
  listCompact: { paddingTop: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.md,
    borderRadius: 16,
  },
  itemTile: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemPlain: { width: 36, alignItems: 'center' },
  itemLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: typography.weight.semibold,
    textAlign: 'left',
  },
  itemLabelActive: { fontWeight: typography.weight.heavy },
  count: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 7,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 12, fontWeight: typography.weight.heavy },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: spacing.xl,
    marginVertical: spacing.sm,
  },
  spacer: { flex: 1 },
  scrollBody: { paddingBottom: spacing.sm },
  footer: { paddingHorizontal: spacing.lg, gap: 10 },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
  },
  signOutLabel: { fontSize: 15, fontWeight: typography.weight.heavy },
  version: {
    fontSize: 12,
    fontWeight: typography.weight.semibold,
    textAlign: 'center',
  },
});
