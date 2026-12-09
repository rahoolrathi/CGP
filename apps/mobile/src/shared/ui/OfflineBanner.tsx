import { palette, radius, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Animated, StyleSheet, Text } from 'react-native';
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
    const timer = setTimeout(() => {
      Animated.timing(slide, {
        toValue: 0,
        duration: reduceMotion ? 0 : 220,
        useNativeDriver: true,
      }).start(({ finished }) => finished && setShown(null));
    }, shown === 'back' ? BACK_ONLINE_MS : OFFLINE_MS);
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
          top: insets.top + 8,
          backgroundColor: bg,
          borderColor: offline && scheme === 'dark' ? colors.border : 'transparent',
          opacity: slide,
          transform: [
            { translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) },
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
    height: 34,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    boxShadow: '0 8px 20px rgba(0,0,0,0.22)',
  },
  text: { color: palette.neutral0, fontSize: 13, fontWeight: typography.weight.bold },
});
