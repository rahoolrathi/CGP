import { minTouchTarget, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { BrandMark } from '../ui/BrandMark';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { tourRef } from '../../features/tour/tourStore';
import { useDrawer } from './DrawerContext';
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
  const { open } = useDrawer();
  const unread = useUnreadCount();

  useEffect(() => {
    void notificationsActions.load();
  }, []);
  const insets = useSafeAreaInsets();

  const buttonBackground = overlay
    ? scheme === 'dark'
      ? 'rgba(255,255,255,0.14)'
      : 'rgba(255,255,255,0.75)'
    : colors.surfaceMuted;
  const iconColor = overlay && scheme === 'dark' ? colors.onHero : colors.primary;

  return (
    <View
      style={[
        styles.bar,
        { paddingTop: insets.top + spacing.sm },
        !overlay && { backgroundColor: colors.background },
      ]}
    >
      <PressableScale
        ref={tourTarget ? tourRef('menu') : undefined}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={t('drawer.open')}
        style={[styles.button, { backgroundColor: buttonBackground }]}
      >
        <Icon name="menu" color={iconColor} size={24} />
      </PressableScale>

      <View style={styles.center}>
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
        style={[styles.button, { backgroundColor: buttonBackground }]}
      >
        <Icon name="bell" color={iconColor} size={24} />
        {unread > 0 && (
          <View
            style={[
              styles.unread,
              { backgroundColor: colors.primary, borderColor: buttonBackground },
            ]}
          />
        )}
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  unread: {
    position: 'absolute',
    top: 11,
    end: 12,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  button: {
    width: minTouchTarget + 4,
    height: minTouchTarget + 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  accessory: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flexShrink: 1, fontSize: 20, fontWeight: typography.weight.bold },
});
