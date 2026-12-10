import { radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../useReduceMotion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { BrandMark } from '../ui/BrandMark';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { headerButtonStyle, HEADER_BUTTON, MenuButton } from './MenuButton';
import {
  notificationsActions,
  useUnreadCount,
} from '../../features/notifications/data/notificationsStore';

interface AppHeaderProps {
  /** Screen title. Without one the CGB Steps logo is shown. */
  title?: string;
  /** Transparent header drawn over a hero background. */
  overlay?: boolean;
  /**
   * Shown centred over the title, e.g. a coin pill once a screen's own header has
   * scrolled away. The screen animates it and passes `titleOpacity` to fade the title.
   */
  accessory?: ReactNode;
  titleOpacity?: Animated.AnimatedInterpolation<number> | Animated.Value;
  /** Small element before the notifications button, e.g. the coin balance. */
  end?: ReactNode;
  /** The menu button is a stop on the first-launch tour (Home only). */
  tourTarget?: boolean;
}

/** Top bar shared by every tab: menu button, logo or title, notifications. */
export function AppHeader({
  title,
  overlay = false,
  accessory,
  titleOpacity,
  end,
  tourTarget = false,
}: AppHeaderProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const unread = useUnreadCount();

  useEffect(() => {
    void notificationsActions.load();
  }, []);
  const insets = useSafeAreaInsets();

  const buttonLook = headerButtonStyle(colors, scheme, overlay);
  const iconColor = overlay && scheme === 'dark' ? colors.onHero : colors.textPrimary;

  return (
    <View
      style={[
        styles.bar,
        { paddingTop: insets.top + spacing.sm },
        !overlay && { backgroundColor: colors.background },
      ]}
    >
      <MenuButton overlay={overlay} tourTarget={tourTarget} />

      <View style={title ? styles.start : styles.center}>
        {title ? (
          <Animated.Text
            style={[styles.title, { color: colors.textPrimary, opacity: titleOpacity ?? 1 }]}
            numberOfLines={1}
            accessibilityRole="header"
          >
            {title}
          </Animated.Text>
        ) : (
          <BrandMark tone={scheme === 'dark' ? 'onDark' : 'onLight'} size={38} />
        )}
        {accessory ? (
          <View style={styles.accessory} pointerEvents="box-none">
            {accessory}
          </View>
        ) : null}
      </View>

      {end}
      <PressableScale
        onPress={() => router.push('/notifications')}
        accessibilityRole="button"
        accessibilityLabel={
          unread
            ? `${t('features.notifications')}, ${t('notifications.unreadCount', { count: unread })}`
            : t('features.notifications')
        }
        style={[styles.button, buttonLook]}
      >
        <Icon name="bell" color={iconColor} size={20} />
        <UnreadBadge count={unread} ring={colors.surface} />
      </PressableScale>
    </View>
  );
}

/** Unread count on the bell. Pops in, and bumps each time a new one arrives. */
function UnreadBadge({ count, ring }: { count: number; ring: string }) {
  const { colors } = useTheme();
  const { i18n } = useTranslation();
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(count > 0 ? 1 : 0));
  const previous = useRef(count);

  useEffect(() => {
    const before = previous.current;
    previous.current = count;
    if (count === before) return;
    if (reduceMotion) {
      scale.setValue(count > 0 ? 1 : 0);
      return;
    }
    const animation =
      count === 0
        ? Animated.timing(scale, { toValue: 0, duration: 160, useNativeDriver: true })
        : Animated.sequence([
            Animated.timing(scale, {
              toValue: before === 0 ? 0 : 1.25,
              duration: before === 0 ? 0 : 110,
              useNativeDriver: true,
            }),
            Animated.spring(scale, {
              toValue: 1,
              friction: 4,
              tension: 160,
              useNativeDriver: true,
            }),
          ]);
    animation.start();
    return () => animation.stop();
  }, [count, reduceMotion, scale]);

  const label =
    count > 99 ? `${(99).toLocaleString(i18n.language)}+` : count.toLocaleString(i18n.language);
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.unread,
        { backgroundColor: colors.primary, borderColor: ring, transform: [{ scale }] },
      ]}
    >
      {count > 0 ? (
        <Animated.Text style={[styles.unreadText, { color: colors.onPrimary }]} numberOfLines={1}>
          {label}
        </Animated.Text>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  unread: {
    position: 'absolute',
    top: 4,
    end: 2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { fontSize: 11, lineHeight: 13, fontWeight: typography.weight.heavy },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: spacing.sm,
    gap: 12,
  },
  button: {
    width: HEADER_BUTTON,
    height: HEADER_BUTTON,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  start: { flex: 1, minWidth: 0, alignItems: 'flex-start', justifyContent: 'center' },
  accessory: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flexShrink: 1,
    fontSize: 20,
    letterSpacing: -0.3,
    fontWeight: typography.weight.bold,
    textAlign: 'left',
  },
});
