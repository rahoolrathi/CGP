import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Dimensions,
  Easing,
  I18nManager,
  PanResponder,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { CoinIcon } from '../../../shared/ui/CoinIcon';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';

export interface RowTone {
  tint: string;
  ink: string;
}

/** How far a row must be dragged toward the start edge to remove it. */
const SWIPE_REMOVE = 90;

/**
 * One notification: type tile (or the sender's initials), title, body and time.
 * Unread rows are tinted with a dot. Drag toward the start edge, or tap the X on a read
 * row, to remove it.
 */
export function NotificationRow({
  first,
  title,
  body,
  time,
  unread,
  icon,
  tone,
  initials,
  coins,
  action,
  onPress,
  onRemove,
}: {
  first: boolean;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  icon: IconName;
  tone: RowTone;
  initials: string | null;
  coins: number | null;
  action: { label: string; onPress: () => void } | null;
  onPress: () => void;
  onRemove: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const [x] = useState(() => new Animated.Value(0));
  const [collapse] = useState(() => new Animated.Value(1));
  // Row height when removal starts, so the gap can close smoothly; null while resting.
  const [closingFrom, setClosingFrom] = useState<number | null>(null);
  const [size] = useState(() => new Map<'height', number>());
  // "Start" is left in LTR and right in RTL; a removing drag goes that way.
  const dir = I18nManager.isRTL ? 1 : -1;
  const width = Dimensions.get('window').width;

  const onLayout = (e: LayoutChangeEvent) => {
    size.set('height', e.nativeEvent.layout.height);
  };

  const slideOut = () => {
    if (reduceMotion) {
      onRemove();
      return;
    }
    setClosingFrom(size.get('height') ?? 0);
    Animated.timing(x, {
      toValue: dir * width,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      Animated.timing(collapse, {
        toValue: 0,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start(() => onRemove());
    });
  };

  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => {
        // Follow drags toward the start edge; resist the other way.
        x.setValue(g.dx * dir > 0 ? g.dx : g.dx / 6);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx * dir > SWIPE_REMOVE || g.vx * dir > 0.8) slideOut();
        else
          Animated.spring(x, {
            toValue: 0,
            useNativeDriver: true,
            speed: 18,
            bounciness: 8,
          }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
      },
    }),
  );

  // Distance dragged toward the start edge, always positive.
  const pulled = Animated.multiply(x, dir);
  const actionOpacity = pulled.interpolate({
    inputRange: [0, 24, 60],
    outputRange: [0, 0.6, 1],
    extrapolate: 'clamp',
  });
  const iconScale = pulled.interpolate({
    inputRange: [0, SWIPE_REMOVE - 10, SWIPE_REMOVE, SWIPE_REMOVE + 20],
    outputRange: [0.5, 0.9, 1.2, 1],
    extrapolate: 'clamp',
  });

  const unreadBg = scheme === 'dark' ? 'rgba(232,120,150,0.08)' : '#FBF5F7';

  return (
    <Animated.View
      onLayout={onLayout}
      style={[
        !first && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
        { backgroundColor: colors.surface },
        closingFrom !== null && {
          height: collapse.interpolate({ inputRange: [0, 1], outputRange: [0, closingFrom] }),
          opacity: collapse,
          overflow: 'hidden',
        },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.behind, { backgroundColor: colors.danger, opacity: actionOpacity }]}
      >
        <Animated.View style={[styles.swipeAction, { transform: [{ scale: iconScale }] }]}>
          <Icon name="trash" color={palette.neutral0} size={22} strokeWidth={2.2} />
          <Text style={styles.actionLabel}>{t('notifications.remove')}</Text>
        </Animated.View>
      </Animated.View>
      <Animated.View
        {...pan.panHandlers}
        style={{ transform: [{ translateX: x }], backgroundColor: colors.surface }}
      >
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={[unread ? t('notifications.unread') : null, title, body, time]
            .filter(Boolean)
            .join('. ')}
          accessibilityActions={[{ name: 'remove', label: t('notifications.remove') }]}
          onAccessibilityAction={(e) => e.nativeEvent.actionName === 'remove' && onRemove()}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: unread ? unreadBg : colors.surface },
            pressed && { opacity: 0.7 },
          ]}
        >
          <View>
            <View style={[styles.tile, { backgroundColor: tone.tint }]}>
              {initials ? (
                <Text style={[styles.initials, { color: tone.ink }]}>{initials}</Text>
              ) : (
                <Icon name={icon} color={tone.ink} size={22} strokeWidth={2.1} />
              )}
            </View>
            {initials ? (
              <View
                style={[
                  styles.mini,
                  { backgroundColor: colors.primary, borderColor: colors.surface },
                ]}
              >
                <Icon name={icon} color={palette.neutral0} size={11} strokeWidth={3} />
              </View>
            ) : null}
          </View>

          <View style={styles.text}>
            <Text
              style={[
                styles.title,
                { color: colors.textPrimary },
                unread && { fontWeight: typography.weight.heavy },
              ]}
            >
              {title}
            </Text>
            {body ? (
              <Text style={[styles.body, { color: colors.textSecondary }]}>{body}</Text>
            ) : null}
            <View style={styles.meta}>
              <Text style={[styles.time, { color: colors.textSecondary }]}>{time}</Text>
              {coins ? (
                <View style={[styles.coins, { backgroundColor: colors.coinMuted }]}>
                  <CoinIcon size={13} />
                  <Text
                    style={[
                      styles.coinsText,
                      { color: scheme === 'dark' ? colors.coin : palette.gold700 },
                    ]}
                  >
                    {`+${coins.toLocaleString(i18n.language)}`}
                  </Text>
                </View>
              ) : null}
            </View>
            {action ? (
              <PressableScale
                onPress={action.onPress}
                accessibilityRole="button"
                style={[styles.action, { backgroundColor: colors.primary }]}
              >
                <Icon name="heart" color={colors.onPrimary} size={14} strokeWidth={2.4} />
                <Text style={[styles.actionText, { color: colors.onPrimary }]}>{action.label}</Text>
              </PressableScale>
            ) : null}
          </View>

          {unread ? (
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          ) : (
            <PressableScale
              onPress={slideOut}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={t('notifications.remove')}
              style={styles.remove}
            >
              <Icon name="close" color={colors.textSecondary} size={15} strokeWidth={2.4} />
            </PressableScale>
          )}
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  behind: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, justifyContent: 'center' },
  swipeAction: { position: 'absolute', end: spacing.xl, alignItems: 'center', gap: 2 },
  actionLabel: { color: palette.neutral0, fontSize: 11, fontWeight: typography.weight.heavy },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 14,
    paddingStart: 14,
    paddingEnd: 6,
  },
  tile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontSize: 15, fontWeight: typography.weight.heavy },
  mini: {
    position: 'absolute',
    end: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 3, minWidth: 0 },
  title: { fontSize: 15, fontWeight: typography.weight.bold, lineHeight: 20, textAlign: 'left' },
  body: { fontSize: 14, lineHeight: 19, textAlign: 'left' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  time: { fontSize: 12, fontWeight: typography.weight.bold },
  coins: {
    height: 22,
    paddingStart: 4,
    paddingEnd: 8,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  coinsText: { fontSize: 12, fontWeight: typography.weight.heavy },
  action: {
    alignSelf: 'flex-start',
    marginTop: 8,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: { fontSize: 13, fontWeight: typography.weight.heavy },
  dot: { width: 9, height: 9, borderRadius: 5, marginTop: 8, marginHorizontal: 15 },
  remove: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
