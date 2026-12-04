import { palette, radius, typography } from '@cgb/ui-tokens';
import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Animated, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarClearance } from '../navigation/TabBar';
import { useOnline } from '../network/connectivity';
import { useTheme } from '../theme/ThemeProvider';
import { useReduceMotion } from '../useReduceMotion';
import { Icon } from './Icon';

const BACK_ONLINE_MS = 2200;

/** Screens that show the tab bar; elsewhere the pill sits near the bottom edge. */
const TAB_PATHS = new Set(['/', '/rankings', '/kudos', '/challenges', '/history']);

type Shown = 'offline' | 'back' | null;

/**
 * App-wide connection pill near the bottom (above the tab bar where there is one), clear of
 * screen titles. Slides in when the connection drops, stays
 * while offline, turns green with "Back online" when it returns, then slides away.
 */
export function OfflineBanner() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const clearance = useTabBarClearance();
  const insets = useSafeAreaInsets();
  const onTab = TAB_PATHS.has(usePathname());
  const reduceMotion = useReduceMotion();
  const online = useOnline();
  const [shown, setShown] = useState<Shown>(online ? null : 'offline');
  const [wasOnline, setWasOnline] = useState(online);
  const [slide] = useState(() => new Animated.Value(0));

  // Derive what to show from connection changes during render (no effect needed).
  if (online !== wasOnline) {
    setWasOnline(online);
    setShown(online ? 'back' : 'offline');
  }

  useEffect(() => {
    if (shown === null) return;
    AccessibilityInfo.announceForAccessibility(
      t(shown === 'offline' ? 'network.offline' : 'network.back'),
    );
    const show = reduceMotion
      ? Animated.timing(slide, { toValue: 1, duration: 0, useNativeDriver: true })
      : Animated.spring(slide, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 6 });
    show.start();
    if (shown !== 'back') return;
    const timer = setTimeout(() => {
      Animated.timing(slide, {
        toValue: 0,
        duration: reduceMotion ? 0 : 220,
        useNativeDriver: true,
      }).start(({ finished }) => finished && setShown(null));
    }, BACK_ONLINE_MS);
    return () => clearTimeout(timer);
  }, [shown, slide, reduceMotion, t]);

  if (shown === null) return null;

  const offline = shown === 'offline';
  const bg = offline ? (scheme === 'dark' ? colors.surface : palette.neutral900) : colors.success;

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.pill,
        {
          // Off the tab screens, stay above the toasts that sit near the bottom edge.
          bottom: onTab ? clearance : insets.bottom + 84,
          backgroundColor: bg,
          borderColor: offline && scheme === 'dark' ? colors.border : 'transparent',
          opacity: slide,
          transform: [
            { translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
            { scale: slide.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
          ],
        },
      ]}
    >
      <Icon
        name={offline ? 'cloudOff' : 'check'}
        color={palette.neutral0}
        size={16}
        strokeWidth={2.4}
      />
      <Text style={styles.text}>{t(offline ? 'network.offline' : 'network.back')}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    boxShadow: '0 8px 20px rgba(0,0,0,0.22)',
  },
  text: { color: palette.neutral0, fontSize: 13, fontWeight: typography.weight.bold },
});
