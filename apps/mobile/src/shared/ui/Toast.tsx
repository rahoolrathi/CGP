import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { useReduceMotion } from '../useReduceMotion';
import { Icon, type IconName } from './Icon';

export type ToastTone = 'success' | 'error' | 'info';

/** Short message shown above the tab bar, e.g. "Kudos posted". */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<ToastTone>('success');
  const [id, setId] = useState(0);
  const show = useCallback((text: string, kind: ToastTone = 'success') => {
    setMessage(text);
    setTone(kind);
    setId((value) => value + 1);
    AccessibilityInfo.announceForAccessibility(text);
  }, []);
  const hide = useCallback(() => setMessage(null), []);
  return { message, tone, id, show, hide };
}

interface ToastProps {
  message: string | null;
  tone?: ToastTone;
  /** Changes for every new message, so the same text shown twice restarts the timer. */
  id: number;
  bottom: number;
  onHide: () => void;
}

const ICONS: Record<ToastTone, IconName> = { success: 'tick', error: 'alert', info: 'info' };
const SHOW_MS = 2400;

/**
 * A floating capsule, like iOS system notices: a tinted icon badge and the message, sprung
 * up from the bottom and faded away. Errors read longer and carry the danger colour.
 */
export function Toast({ message, tone = 'success', id, bottom, onHide }: ToastProps) {
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const [enter] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!message) return;
    enter.setValue(0);
    const show = reduceMotion
      ? Animated.timing(enter, { toValue: 1, duration: 120, useNativeDriver: true })
      : Animated.spring(enter, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 8 });
    show.start();
    timer.current = setTimeout(
      () => {
        Animated.timing(enter, { toValue: 0, duration: 200, useNativeDriver: true }).start(
          ({ finished }) => finished && onHide(),
        );
      },
      tone === 'error' ? SHOW_MS + 1200 : SHOW_MS,
    );
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [message, id, tone, enter, onHide, reduceMotion]);

  if (!message) return null;

  const dark = scheme === 'dark';
  const ink = tone === 'error' ? colors.danger : tone === 'info' ? colors.primary : colors.success;

  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom }]}>
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.toast,
          {
            backgroundColor: dark ? palette.neutral800 : palette.neutral0,
            borderColor: dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)',
            opacity: enter,
            transform: [
              { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
              { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
            ],
          },
        ]}
      >
        <View style={[styles.badge, { backgroundColor: ink }]}>
          <Icon name={ICONS[tone]} color={palette.neutral0} size={15} strokeWidth={3} />
        </View>
        <Text style={[styles.text, { color: colors.textPrimary }]} numberOfLines={2}>
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 20,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '100%',
    minHeight: 48,
    paddingStart: 10,
    paddingEnd: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: '0 12px 32px rgba(20, 6, 11, 0.18), 0 2px 6px rgba(20, 6, 11, 0.08)',
  },
  badge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flexShrink: 1, fontSize: 14, lineHeight: 19, fontWeight: typography.weight.semibold },
});
