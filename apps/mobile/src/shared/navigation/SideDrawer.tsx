import { palette, typography } from '@cgb/ui-tokens';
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
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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
    { key: 'calories', icon: 'utensils', label: t('calories.title'), href: '/calories' },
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

  const cardLook = dark
    ? { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.track }
    : { backgroundColor: colors.surface, boxShadow: '0 6px 24px rgba(94, 14, 38, 0.08)' };

  const stats: {
    icon: IconName;
    ink: string;
    fill?: string;
    value: string | null;
    label: string;
  }[] = [
    {
      icon: 'footprints',
      ink: palette.neutral0,
      value: todaySteps === null ? null : format(todaySteps),
      label: t('drawer.steps'),
    },
    {
      icon: 'flame',
      ink: '#F6B37A',
      fill: palette.ember400,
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
          {
            width,
            backgroundColor: colors.background,
            paddingTop: insets.top + 8,
            paddingBottom: insets.bottom + 16,
            transform: [{ translateX }],
          },
        ]}
        accessibilityViewIsModal
      >
        <PressableScale
          onPress={() => go('/profile')}
          accessibilityRole="button"
          accessibilityLabel={`${employee.fullName}, ${t('drawer.profileA11y', { percent })}`}
          style={styles.profileCard}
        >
          <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id="drawerCard" x1="0.33" y1="0" x2="0.67" y2="1">
                <Stop offset="0" stopColor="#A8264D" />
                <Stop offset="0.45" stopColor={palette.maroon500} />
                <Stop offset="1" stopColor={palette.maroon700} />
              </LinearGradient>
            </Defs>
            <Rect width="100" height="100" fill="url(#drawerCard)" />
          </Svg>
          <View style={styles.glow} pointerEvents="none" />

          <View style={styles.profileRow}>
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
              <Text style={styles.name} numberOfLines={1}>
                {employee.fullName}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {`${employee.departmentName} · ${employee.employeeId}`}
              </Text>
            </View>
            <Icon name="chevron" color="rgba(255,255,255,0.8)" size={20} strokeWidth={2.2} />
          </View>

          <View style={styles.stats}>
            {stats.map((s) => (
              <View
                key={s.label}
                style={styles.stat}
                accessible
                accessibilityLabel={s.value === null ? s.label : `${s.label}: ${s.value}`}
              >
                <Icon name={s.icon} color={s.ink} fill={s.fill} size={16} strokeWidth={2} />
                {s.value === null ? (
                  <Skeleton>
                    <Bone w={30} h={14} r={7} onDark />
                  </Skeleton>
                ) : (
                  <Text style={styles.statValue} numberOfLines={1}>
                    {s.value}
                  </Text>
                )}
              </View>
            ))}
          </View>
        </PressableScale>

        {/* The grid and More card scroll on short screens and large text; the footer stays. */}
        <ScrollView
          style={styles.spacer}
          contentContainerStyle={styles.scrollBody}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.grid}>
            {items.map((item) => {
              const tone = TONES[item.key] ?? FALLBACK_TONE;
              const [ink, soft] = dark ? tone.dark : tone.light;
              const active = pathname === item.href;
              return (
                <PressableScale
                  key={item.key}
                  onPress={() => go(item.href)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={
                    item.count
                      ? `${item.label}, ${t('notifications.unreadCount', { count: item.count })}`
                      : item.label
                  }
                  style={[
                    styles.tile,
                    { height: compact ? 76 : 84 },
                    cardLook,
                    active && { borderWidth: 2, borderColor: colors.primary },
                  ]}
                >
                  <View style={[styles.tileIcon, { backgroundColor: soft }]}>
                    <Icon name={item.icon} color={ink} size={19} strokeWidth={2} />
                  </View>
                  <Text style={[styles.tileLabel, { color: colors.textPrimary }]} numberOfLines={1}>
                    {item.label}
                  </Text>
                  {item.count ? (
                    <View style={styles.count}>
                      <Text style={styles.countText}>
                        {item.count > 99 ? `${format(99)}+` : format(item.count)}
                      </Text>
                    </View>
                  ) : null}
                </PressableScale>
              );
            })}
          </View>

          <View style={[styles.moreCard, cardLook]}>
            {more.map((item, i) => (
              <Pressable
                key={item.key}
                onPress={() => go(item.href)}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                style={({ pressed }) => [
                  styles.moreRow,
                  i > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: colors.track,
                  },
                  pressed && { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <Icon name={item.icon} color={colors.textMuted} size={20} strokeWidth={2} />
                <Text style={[styles.moreLabel, { color: colors.textPrimary }]} numberOfLines={1}>
                  {item.label}
                </Text>
                <Icon name="chevron" color={colors.textMuted} size={18} strokeWidth={2} />
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <PressableScale
            onPress={() => setSignOutOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('profile.signOut')}
            style={[styles.signOut, { backgroundColor: dark ? palette.maroon900 : '#FBEFF3' }]}
          >
            <Icon
              name="logout"
              color={dark ? palette.maroon100 : colors.primary}
              size={19}
              strokeWidth={2.3}
            />
            <Text
              style={[styles.signOutLabel, { color: dark ? palette.maroon100 : colors.primary }]}
            >
              {t('profile.signOut')}
            </Text>
          </PressableScale>
          <Text style={[styles.version, { color: colors.textMuted }]}>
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

/** Icon ink and its soft circle, per item, in light and dark (same tints as Home). */
const TONES: Record<string, { light: [string, string]; dark: [string, string] }> = {
  badges: { light: ['#8C6F12', '#FBF1D6'], dark: ['#F1D58A', '#3B3220'] },
  water: { light: ['#2A74C0', '#EEF5FB'], dark: ['#6FB6F0', '#1B2A38'] },
  calories: { light: ['#2E7D4F', '#E8F3EC'], dark: ['#5FB383', '#1E2E24'] },
  challenges: { light: ['#8A1538', '#FBEFF3'], dark: ['#C9617F', '#3A0818'] },
  kudos: { light: ['#A8264D', '#FBEFF3'], dark: ['#E08AA3', '#3A0818'] },
  notifications: { light: ['#D9621A', '#FDEBD8'], dark: ['#F6B37A', '#3A2416'] },
};

const FALLBACK_TONE = TONES.challenges ?? {
  light: ['#8A1538', '#FBEFF3'],
  dark: ['#C9617F', '#3A0818'],
};

const AVATAR = 56;
const AVATAR_R = 26;
const AVATAR_LENGTH = 2 * Math.PI * AVATAR_R;

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(12, 6, 9, 0.5)' },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    overflow: 'hidden',
    paddingHorizontal: 16,
    gap: 16,
    borderTopEndRadius: 28,
    borderBottomEndRadius: 28,
    boxShadow: '0 0 40px rgba(0,0,0,0.25)',
  },
  profileCard: { borderRadius: 26, overflow: 'hidden', padding: 16, gap: 14 },
  glow: {
    position: 'absolute',
    top: -50,
    end: -40,
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: palette.gold300,
    opacity: 0.12,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarWrap: { width: AVATAR, height: AVATAR, alignItems: 'center', justifyContent: 'center' },
  avatar: {
    width: AVATAR - 12,
    height: AVATAR - 12,
    borderRadius: (AVATAR - 12) / 2,
    backgroundColor: palette.maroon100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { color: palette.maroon700, fontSize: 16, fontWeight: typography.weight.heavy },
  profileText: { flex: 1, minWidth: 0, gap: 2 },
  name: {
    color: palette.neutral0,
    fontSize: 18,
    lineHeight: 22,
    fontWeight: typography.weight.bold,
    textAlign: 'left',
  },
  meta: { color: 'rgba(255,255,255,0.78)', fontSize: 12, lineHeight: 16, textAlign: 'left' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: {
    flex: 1,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  statValue: {
    flexShrink: 1,
    color: palette.neutral0,
    fontSize: 15,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
  },
  spacer: { flex: 1, marginHorizontal: -16 },
  scrollBody: { paddingHorizontal: 16, paddingBottom: 4, gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '47%',
    flexGrow: 1,
    borderRadius: 22,
    paddingVertical: 12,
    paddingHorizontal: 14,
    justifyContent: 'space-between',
  },
  tileIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: typography.weight.semibold,
    textAlign: 'left',
  },
  count: {
    position: 'absolute',
    top: 12,
    end: 12,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: '#D9621A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { color: palette.neutral0, fontSize: 12, fontWeight: typography.weight.heavy },
  moreCard: { borderRadius: 22, paddingVertical: 4, overflow: 'hidden' },
  moreRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  moreLabel: { flex: 1, fontSize: 15, fontWeight: typography.weight.medium, textAlign: 'left' },
  footer: { gap: 10, alignItems: 'center' },
  signOut: {
    alignSelf: 'stretch',
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 18,
  },
  signOutLabel: { fontSize: 15, fontWeight: typography.weight.bold },
  version: { fontSize: 11 },
});
