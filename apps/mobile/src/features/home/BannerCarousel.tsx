import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';

export interface Banner {
  key: string;
  title: string;
  body: string;
  action?: string;
  icon: IconName;
  colors: [string, string];
  onPress?: () => void;
}

const HEIGHT = 168;
const GAP = spacing.md;

/** Swipeable promo banners with page dots. Admin announcements will feed this later. */
export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const { colors } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const width = screenWidth - spacing.lg * 2;
  const [page, setPage] = useState(0);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(Math.abs(event.nativeEvent.contentOffset.x) / (width + GAP));
    if (next !== page) setPage(Math.min(Math.max(next, 0), banners.length - 1));
  };

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={width + GAP}
        decelerationRate="fast"
        disableIntervalMomentum
        contentContainerStyle={styles.track}
        onScroll={onScroll}
        scrollEventThrottle={32}
      >
        {banners.map((banner) => (
          <PressableScale
            key={banner.key}
            onPress={banner.onPress}
            disabled={!banner.onPress}
            accessibilityRole={banner.onPress ? 'button' : undefined}
            accessibilityLabel={`${banner.title}. ${banner.body}`}
            pressedScale={0.98}
            style={[styles.banner, { width }]}
          >
            <Svg
              style={StyleSheet.absoluteFill}
              viewBox="0 0 360 168"
              preserveAspectRatio="xMidYMid slice"
            >
              <Defs>
                <LinearGradient id={`banner-${banner.key}`} x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor={banner.colors[0]} />
                  <Stop offset="1" stopColor={banner.colors[1]} />
                </LinearGradient>
              </Defs>
              <Rect width="360" height="168" fill={`url(#banner-${banner.key})`} />
              <Circle cx="320" cy="150" r="110" fill={palette.neutral0} opacity={0.08} />
              <Circle cx="330" cy="20" r="50" fill={palette.neutral0} opacity={0.08} />
              <Path
                d="M-10 140 C 60 110, 120 170, 200 130"
                stroke={palette.gold300}
                strokeOpacity={0.35}
                strokeWidth={2}
                strokeDasharray="2 8"
                strokeLinecap="round"
                fill="none"
              />
            </Svg>

            <View style={styles.text}>
              <Text style={styles.title} numberOfLines={2}>
                {banner.title}
              </Text>
              <Text style={styles.body} numberOfLines={3}>
                {banner.body}
              </Text>
              {banner.action && (
                <View style={styles.action}>
                  <Text style={styles.actionText}>{banner.action}</Text>
                  <Icon name="chevron" color={palette.maroon700} size={14} strokeWidth={2.5} />
                </View>
              )}
            </View>
            <View style={styles.art}>
              <Icon name={banner.icon} color={palette.neutral0} size={64} strokeWidth={1.4} />
            </View>
          </PressableScale>
        ))}
      </ScrollView>

      <View
        style={styles.dots}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {banners.map((banner, index) => (
          <View
            key={banner.key}
            style={[
              styles.dot,
              index === page
                ? { width: 28, backgroundColor: colors.primary }
                : { backgroundColor: colors.border },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  track: {
    paddingHorizontal: spacing.lg,
    gap: GAP,
  },
  banner: {
    height: HEIGHT,
    borderRadius: radius.xl,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.xl,
  },
  text: { flex: 1, gap: spacing.xs },
  title: {
    color: palette.neutral0,
    fontSize: 21,
    lineHeight: 26,
    fontWeight: typography.weight.bold,
    textAlign: 'left',
  },
  body: { color: palette.neutral0, opacity: 0.88, fontSize: 14, lineHeight: 19, textAlign: 'left' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: palette.gold300,
  },
  actionText: { color: palette.maroon700, fontSize: 13, fontWeight: typography.weight.bold },
  art: {
    width: 96,
    height: 96,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginStart: spacing.md,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
});
