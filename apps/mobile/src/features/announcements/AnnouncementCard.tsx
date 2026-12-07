import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { announcementText, type Announcement } from './data/model';
import { timeAgo } from './timeAgo';

/** Pinned announcement on Home: tap for the full text, X to hide it (it stays in Notifications). */
export function AnnouncementCard({
  announcement,
  onOpen,
  onHide,
}: {
  announcement: Announcement;
  onOpen: () => void;
  onHide: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const { title, body } = announcementText(announcement, i18n.language);
  const meta = `${t(announcement.forEveryone ? 'announcements.everyone' : 'announcements.yourDepartment')} · ${timeAgo(announcement.publishedAt, t)}`;

  return (
    <View style={styles.wrap}>
      <PressableScale
        onPress={onOpen}
        pressedScale={0.98}
        accessibilityRole="button"
        accessibilityLabel={[announcement.read ? null : t('announcements.new'), title, body, meta]
          .filter(Boolean)
          .join('. ')}
        accessibilityHint={t('announcements.openHint')}
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: dark ? StyleSheet.hairlineWidth : 0,
            boxShadow: dark ? undefined : '0 10px 28px rgba(94, 14, 38, 0.14)',
          },
        ]}
      >
        <WavingTile wave={!announcement.read} />
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
              {title}
            </Text>
            {!announcement.read && (
              <View style={[styles.dot, { backgroundColor: colors.primary }]} />
            )}
          </View>
          <Text style={[styles.body, { color: colors.textSecondary }]} numberOfLines={2}>
            {body}
          </Text>
          <Text style={[styles.meta, { color: colors.primary }]}>{meta}</Text>
        </View>
      </PressableScale>
      <Pressable
        onPress={onHide}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('announcements.hide')}
        style={({ pressed }) => [
          styles.hide,
          { backgroundColor: colors.surfaceMuted, opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Icon name="close" size={14} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

/** Gold megaphone tile; it waves gently while the announcement is unread. */
function WavingTile({ wave }: { wave: boolean }) {
  const reduceMotion = useReduceMotion();
  const [angle] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!wave || reduceMotion) {
      angle.setValue(0);
      return;
    }
    const step = (toValue: number, duration: number) =>
      Animated.timing(angle, {
        toValue,
        duration,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      });
    const loop = Animated.loop(
      Animated.sequence([
        step(-10, 260),
        step(8, 260),
        step(-4, 220),
        step(0, 200),
        Animated.delay(1700),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [angle, wave, reduceMotion]);

  const rotate = angle.interpolate({ inputRange: [-10, 10], outputRange: ['-10deg', '10deg'] });
  return (
    <Animated.View style={[styles.tile, { transform: [{ rotate }] }]}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 48 48">
        <Defs>
          <LinearGradient id="annTile" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={palette.gold300} />
            <Stop offset="1" stopColor={palette.gold500} />
          </LinearGradient>
        </Defs>
        <Rect width="48" height="48" rx="16" fill="url(#annTile)" />
      </Svg>
      <Icon name="megaphone" size={24} color={palette.maroon700} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: spacing.lg },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    padding: spacing.lg,
    paddingEnd: 44,
    borderRadius: 24,
  },
  tile: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flexShrink: 1, fontSize: 16, fontWeight: typography.weight.heavy, textAlign: 'left' },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  body: { marginTop: spacing.xs, fontSize: 14, lineHeight: 20, textAlign: 'left' },
  meta: {
    marginTop: spacing.sm,
    fontSize: 12,
    fontWeight: typography.weight.bold,
    textAlign: 'left',
  },
  hide: {
    position: 'absolute',
    top: spacing.sm,
    end: spacing.sm,
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
