import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text } from 'react-native';
import { Icon } from '../../../shared/ui/Icon';

/** Short message shown above the tab bar, e.g. "Kudos posted". */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const [id, setId] = useState(0);
  const show = useCallback((text: string) => {
    setMessage(text);
    setId((value) => value + 1);
    AccessibilityInfo.announceForAccessibility(text);
  }, []);
  const hide = useCallback(() => setMessage(null), []);
  return { message, id, show, hide };
}

interface ToastProps {
  message: string | null;
  /** Changes for every new message, so the same text shown twice restarts the timer. */
  id: number;
  bottom: number;
  onHide: () => void;
}

export function Toast({ message, id, bottom, onHide }: ToastProps) {
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!message) return;
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(
        ({ finished }) => finished && onHide(),
      );
    }, 2200);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [message, id, opacity, onHide]);

  if (!message) return null;

  const translateY = opacity.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.toast, { bottom, opacity, transform: [{ translateY }] }]}
    >
      <Icon name="check" color={palette.gold300} size={18} strokeWidth={2.6} />
      <Text style={styles.text}>{message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg - 4,
    backgroundColor: palette.neutral900,
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)',
  },
  text: { flex: 1, color: palette.neutral0, fontSize: 14, fontWeight: typography.weight.semibold },
});
