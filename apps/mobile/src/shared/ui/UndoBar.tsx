import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text } from 'react-native';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

export interface UndoNotice {
  text: string;
  undo?: () => void;
  /** Changes for every new notice, so the same text shown twice restarts the timer. */
  key: number;
}

/** Dark bar at the bottom with an optional Undo, hidden after `duration` ms. */
export function UndoBar({
  notice,
  bottom,
  onHide,
  icon = 'check',
  iconColor = palette.gold300,
  duration = 3000,
}: {
  notice: UndoNotice | null;
  bottom: number;
  onHide: () => void;
  icon?: IconName;
  iconColor?: string;
  duration?: number;
}) {
  const { t } = useTranslation();
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!notice) return;
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(
        ({ finished }) => finished && onHide(),
      );
    }, duration);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [notice, opacity, onHide, duration]);

  if (!notice) return null;
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.bar,
        {
          bottom,
          opacity,
          transform: [
            { translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
          ],
        },
      ]}
    >
      <Icon name={icon} color={iconColor} size={18} />
      <Text style={styles.text}>{notice.text}</Text>
      {notice.undo ? (
        <PressableScale onPress={notice.undo} accessibilityRole="button" style={styles.button}>
          <Text style={styles.buttonText}>{t('common.undo')}</Text>
        </PressableScale>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingStart: spacing.lg,
    paddingEnd: spacing.sm,
    minHeight: 52,
    borderRadius: radius.md + 4,
    backgroundColor: palette.neutral900,
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)',
  },
  text: { flex: 1, color: palette.neutral0, fontSize: 14, fontWeight: typography.weight.semibold },
  button: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
  },
  buttonText: { color: palette.gold300, fontSize: 14, fontWeight: typography.weight.heavy },
});
