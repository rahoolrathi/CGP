import { palette, radius, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnline } from '../network/connectivity';
import { useTheme } from '../theme/ThemeProvider';
import { useReduceMotion } from '../useReduceMotion';
import { Icon } from './Icon';

const BACK_ONLINE_MS = 2000;
/** Like most apps, the offline notice is a short heads-up, not a chip that stays on screen. */
const OFFLINE_MS = 3000;

type Shown = 'offline' | 'back' | null;

/**
 * A brief notice under the status bar when the connection drops or returns, then it slides
 * away. While offline the app keeps showing saved data; actions that need the network explain
 * themselves (see OfflineSheet), so nothing has to stay on screen.
 */
export function OfflineBanner() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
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
    const timer = setTimeout(
      () => {
        Animated.timing(slide, {
          toValue: 0,
          duration: reduceMotion ? 0 : 220,
          useNativeDriver: true,
        }).start(({ finished }) => finished && setShown(null));
      },
      shown === 'back' ? BACK_ONLINE_MS : OFFLINE_MS,
    );
    return () => clearTimeout(timer);
  }, [shown, slide, reduceMotion, t]);

  if (shown === null) return null;

  const offline = shown === 'offline';
  const dark = scheme === 'dark';
  const accent = offline ? palette.ember500 : colors.success;

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.pill,
        {
          top: insets.top + 6,
          backgroundColor: dark ? palette.neutral800 : palette.neutral900,
          borderColor: dark ? 'rgba(255,255,255,0.08)' : 'transparent',
          opacity: slide,
          transform: [
            { translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) },
            { scale: slide.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) },
          ],
        },
      ]}
    >
      <View style={[styles.badge, { backgroundColor: accent }]}>
        <Icon
          name={offline ? 'wifiOff' : 'check'}
          color={palette.neutral0}
          size={14}
          strokeWidth={2.6}
        />
      </View>
      <View style={styles.words}>
        <Text style={styles.title} numberOfLines={1}>
          {t(offline ? 'network.offlineTitle' : 'network.back')}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {t(offline ? 'network.savedData' : 'network.backShort')}
        </Text>
      </View>
    </Animated.View>
  );
}

/** A Dynamic-Island-like capsule: dark, compact, a coloured status dot and two short lines. */
const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    paddingStart: 8,
    paddingEnd: 18,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: '0 10px 28px rgba(0,0,0,0.28)',
  },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { gap: 1 },
  title: { color: palette.neutral0, fontSize: 13, fontWeight: typography.weight.bold },
  sub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: typography.weight.medium },
});
