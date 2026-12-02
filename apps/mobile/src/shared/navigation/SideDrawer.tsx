import { minTouchTarget, palette, radius, spacing, typography } from '@cgb/ui-tokens';
import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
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
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useCurrentEmployee } from '../../features/identity/currentEmployee';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { useReduceMotion } from '../useReduceMotion';
import { useDrawer } from './DrawerContext';
import { featureIcons, type FeatureId } from './features';

interface MenuItem {
  key: string;
  icon: IconName;
  label: string;
  href: Href;
}

const soon = (feature: FeatureId): Href => ({ pathname: '/soon/[feature]', params: { feature } });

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
  const { t } = useTranslation();
  const { isOpen, close } = useDrawer();
  const employee = useCurrentEmployee();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { scheme } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const width = Math.min(screenWidth * 0.84, 360);
  const direction = I18nManager.isRTL ? 1 : -1;

  const [progress] = useState(() => new Animated.Value(0));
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

  // The menu is dark maroon, so the status bar icons turn light while it is open.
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
    {
      key: 'profile',
      icon: featureIcons.profile,
      label: t('features.profile'),
      href: soon('profile'),
    },
    { key: 'badges', icon: featureIcons.badges, label: t('features.badges'), href: soon('badges') },
    {
      key: 'challenges',
      icon: featureIcons.challenges,
      label: t('features.challenges'),
      href: '/challenges',
    },
    { key: 'events', icon: featureIcons.events, label: t('features.events'), href: soon('events') },
    { key: 'kudos', icon: featureIcons.kudos, label: t('features.kudos'), href: '/kudos' },
    {
      key: 'coinShop',
      icon: featureIcons.coinShop,
      label: t('features.coinShop'),
      href: soon('coinShop'),
    },
    {
      key: 'notifications',
      icon: featureIcons.notifications,
      label: t('features.notifications'),
      href: soon('notifications'),
    },
    { key: 'settings', icon: 'settings', label: t('settings.title'), href: '/settings' },
    { key: 'help', icon: featureIcons.help, label: t('features.help'), href: soon('help') },
    { key: 'about', icon: featureIcons.about, label: t('features.about'), href: soon('about') },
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
        style={[styles.panel, { width, transform: [{ translateX }] }]}
        accessibilityViewIsModal
      >
        <Svg
          style={StyleSheet.absoluteFill}
          viewBox="0 0 360 800"
          preserveAspectRatio="xMidYMid slice"
        >
          <Defs>
            <LinearGradient id="drawer" x1="0" y1="0" x2="0.4" y2="1">
              <Stop offset="0" stopColor={palette.maroon400} />
              <Stop offset="1" stopColor={palette.maroon700} />
            </LinearGradient>
          </Defs>
          <Rect width="360" height="800" fill="url(#drawer)" />
          <Path
            d="M-40 120 C 120 40, 220 260, 420 140"
            stroke={palette.neutral0}
            strokeOpacity={0.06}
            strokeWidth={60}
            fill="none"
          />
          <Path
            d="M-40 620 C 100 520, 260 760, 420 600"
            stroke={palette.neutral0}
            strokeOpacity={0.05}
            strokeWidth={90}
            fill="none"
          />
          <Circle cx="330" cy="40" r="90" fill={palette.gold300} opacity={0.08} />
        </Svg>

        <ScrollView
          contentContainerStyle={{
            paddingTop: insets.top + spacing.lg,
            paddingBottom: insets.bottom + spacing.xl,
          }}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.closeRow}>
            <PressableScale
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={t('drawer.close')}
              style={styles.closeButton}
            >
              <Icon name="close" color={palette.neutral0} size={22} />
            </PressableScale>
          </View>

          <View style={styles.profile}>
            <View style={styles.avatarRing}>
              <View style={styles.avatar}>
                <Text style={styles.initials}>{initialsOf(employee.fullName)}</Text>
              </View>
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {employee.fullName}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {`${employee.employeeId} · ${employee.departmentName}`}
            </Text>
          </View>

          <Text style={styles.section}>{t('drawer.menu')}</Text>

          {items.map((item) => (
            <Pressable
              key={item.key}
              onPress={() => go(item.href)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
            >
              <Icon name={item.icon} color={palette.neutral0} size={24} strokeWidth={1.8} />
              <Text style={styles.itemLabel}>{item.label}</Text>
            </Pressable>
          ))}

          <View style={styles.divider} />

          <Text style={styles.version}>
            {t('drawer.version', { version: Constants.expoConfig?.version ?? '' })}
          </Text>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const glass = 'rgba(255,255,255,0.14)';

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(20, 6, 11, 0.55)' },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    overflow: 'hidden',
    borderTopEndRadius: radius.xl,
    borderBottomEndRadius: radius.xl,
  },
  closeRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.lg },
  closeButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.pill,
    backgroundColor: glass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profile: { alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xl },
  avatarRing: {
    padding: 4,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: palette.gold300,
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: radius.pill,
    backgroundColor: glass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { color: palette.neutral0, fontSize: 30, fontWeight: typography.weight.bold },
  name: { color: palette.neutral0, fontSize: 20, fontWeight: typography.weight.bold },
  meta: { color: palette.neutral0, opacity: 0.75, fontSize: 14 },
  section: {
    color: palette.gold300,
    fontSize: 18,
    fontWeight: typography.weight.bold,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xl,
    textAlign: 'left',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: 52,
    paddingHorizontal: spacing.xl,
  },
  itemPressed: { backgroundColor: glass },
  itemLabel: {
    color: palette.neutral0,
    fontSize: 17,
    fontWeight: typography.weight.semibold,
    textAlign: 'left',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginHorizontal: spacing.xl,
    marginVertical: spacing.md,
  },
  version: {
    color: palette.neutral0,
    opacity: 0.5,
    fontSize: 12,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    textAlign: 'left',
  },
});
