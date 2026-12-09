import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { Icon } from '../../../shared/ui/Icon';

export interface PodiumItem {
  key: string;
  place: 1 | 2 | 3;
  name: string;
  value: string;
  accessibilityLabel: string;
  /** Draws the avatar or tile at the given size. */
  renderBadge: (size: number, ring: string) => ReactNode;
  onPress: () => void;
}

interface PodiumProps {
  title: string;
  subtitle: string;
  accessory?: ReactNode;
  items: PodiumItem[];
  /** Changes whenever the data changes, to replay the rise. */
  playKey: string;
  /** Shown on the stage when nobody has steps yet for this period. */
  emptyTitle?: string;
  emptyBody?: string;
}

const MEDALS = {
  1: [palette.gold300, palette.gold500],
  2: ['#F1F1F1', '#B8B8B8'],
  3: ['#E9B98F', '#B9784A'],
} as const;
const BLOCK = { 1: 100, 2: 74, 3: 56 } as const;
/** Second, first, third: the classic podium order. */
const ORDER = [2, 1, 3] as const;

/** Maroon hero with the top three on a podium. Steps rise in, number one gets a crown. */
export function Podium({
  title,
  subtitle,
  accessory,
  items,
  playKey,
  emptyTitle,
  emptyBody,
}: PodiumProps) {
  const reduceMotion = useReduceMotion();
  const [rise] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduceMotion) return;
    rise.setValue(0);
    Animated.spring(rise, {
      toValue: 1,
      useNativeDriver: true,
      damping: 16,
      stiffness: 140,
    }).start();
  }, [playKey, rise, reduceMotion]);

  return (
    <View style={styles.card} accessibilityRole="summary">
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 340" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="podium" x1="0" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor={palette.maroon400} />
            <Stop offset="1" stopColor={palette.maroon700} />
          </LinearGradient>
          <RadialGradient id="podiumGlow" cx="0.5" cy="0.05" r="0.55">
            <Stop offset="0" stopColor={palette.gold300} stopOpacity="0.32" />
            <Stop offset="1" stopColor={palette.gold300} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="360" height="340" fill="url(#podium)" />
        <Rect width="360" height="340" fill="url(#podiumGlow)" />
      </Svg>

      <View style={styles.header}>
        <View style={styles.titles}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {accessory}
      </View>

      {items.length === 0 && emptyTitle ? (
        <View style={styles.emptyStage} accessible accessibilityRole="text">
          <View style={styles.emptyIcon}>
            <Icon name="trophy" color={palette.gold300} size={28} />
          </View>
          <Text style={styles.emptyTitle}>{emptyTitle}</Text>
          {emptyBody ? <Text style={styles.emptyBody}>{emptyBody}</Text> : null}
        </View>
      ) : (
        <View style={styles.stage}>
          {ORDER.map((place, index) => {
            const item = items.find((i) => i.place === place);
            if (!item) return <View key={place} style={styles.column} />;
            const first = place === 1;
            const size = first ? 72 : 58;
            const delay = [0.15, 0, 0.3][index] ?? 0;
            const progress = rise.interpolate({
              inputRange: [delay, Math.min(delay + 0.7, 1)],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            });
            return (
              <PressableScale
                key={item.key}
                onPress={item.onPress}
                accessibilityRole="button"
                accessibilityLabel={item.accessibilityLabel}
                style={styles.column}
              >
                <Animated.View
                  style={[
                    styles.person,
                    {
                      opacity: progress,
                      transform: [
                        {
                          scale: progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.6, 1],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  {first && (
                    <Svg width={30} height={30} viewBox="0 0 24 24" style={styles.crown}>
                      <Path
                        d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"
                        fill={palette.gold300}
                        stroke={palette.gold500}
                        strokeWidth={1.2}
                      />
                    </Svg>
                  )}
                  <View>
                    {item.renderBadge(size, first ? palette.gold300 : 'rgba(255,255,255,0.7)')}
                    <View
                      style={[
                        styles.medal,
                        { backgroundColor: MEDALS[place][0], borderColor: MEDALS[place][1] },
                      ]}
                    >
                      <Text style={styles.medalText}>{place}</Text>
                    </View>
                  </View>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.value} numberOfLines={1}>
                    {item.value}
                  </Text>
                </Animated.View>
                <Animated.View
                  style={[
                    styles.block,
                    first && styles.blockFirst,
                    {
                      height: BLOCK[place],
                      transform: [
                        {
                          translateY: progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: [BLOCK[place], 0],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <Text style={styles.blockText}>{place}</Text>
                </Animated.View>
              </PressableScale>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  emptyStage: { alignItems: 'center', gap: 8, paddingVertical: 28, paddingHorizontal: 24 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginBottom: 4,
  },
  emptyTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  emptyBody: { color: 'rgba(255,255,255,0.8)', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    paddingTop: spacing.md + 2,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    boxShadow: '0 12px 28px rgba(94, 14, 38, 0.28)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
    paddingHorizontal: 4,
  },
  titles: { gap: 2 },
  title: {
    color: palette.gold300,
    fontSize: 11,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  subtitle: { color: 'rgba(255,255,255,0.75)', fontSize: 12, textAlign: 'left' },
  stage: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, paddingTop: 28 },
  column: { flex: 1, minWidth: 0, alignItems: 'stretch' },
  person: { alignItems: 'center', gap: 4, marginBottom: 8 },
  crown: { marginBottom: -6 },
  medal: {
    position: 'absolute',
    end: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalText: { color: '#3A2A05', fontSize: 11, fontWeight: typography.weight.heavy },
  name: {
    color: palette.neutral0,
    fontSize: 13,
    fontWeight: typography.weight.bold,
    maxWidth: '100%',
    marginTop: 4,
  },
  value: { color: palette.gold300, fontSize: 12, fontWeight: typography.weight.bold },
  block: {
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    paddingTop: 8,
  },
  blockFirst: { backgroundColor: 'rgba(241,213,138,0.3)' },
  blockText: { color: 'rgba(255,255,255,0.92)', fontSize: 22, fontWeight: typography.weight.heavy },
});
