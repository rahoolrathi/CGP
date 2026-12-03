import { palette, typography } from '@cgb/ui-tokens';
import { useEffect, useId, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Pattern, Polygon, Rect, Stop } from 'react-native-svg';
import { Icon } from '../../../shared/ui/Icon';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import type { Emblem as EmblemData } from '../data';
import { emblemIconNames, looks } from './look';

/** SVG ids must be plain; React's ids contain colons. */
const useSvgId = (prefix: string) => `${prefix}${useId().replace(/[^\w]/g, '')}`;

/** Diagonal gradient that fills its parent, optionally with soft stripes. */
export function GradientFill({
  colors,
  stripes = false,
}: {
  colors: readonly [string, string];
  stripes?: boolean;
}) {
  const gradient = useSvgId('g');
  const pattern = useSvgId('p');
  // Android sizes a percentage-sized Svg before layout, so measure and draw in real pixels.
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      style={styles.fill}
      pointerEvents="none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (!size || size.width !== width || size.height !== height) setSize({ width, height });
      }}
    >
      {size && (
        <Svg width={size.width} height={size.height}>
          <Defs>
            <LinearGradient id={gradient} x1="0" y1="0" x2="0.7" y2="1">
              <Stop offset="0" stopColor={colors[0]} />
              <Stop offset="1" stopColor={colors[1]} />
            </LinearGradient>
            <Pattern
              id={pattern}
              width="28"
              height="28"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <Rect width="14" height="28" fill={palette.neutral0} fillOpacity={0.06} />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${gradient})`} />
          {stripes && <Rect width="100%" height="100%" fill={`url(#${pattern})`} />}
        </Svg>
      )}
    </View>
  );
}

const OUTER = '50,0 93.3,25 93.3,75 50,100 6.7,75 6.7,25';
const INNER = '50,6 88.1,28 88.1,72 50,94 11.9,72 11.9,28';

/** Hexagon badge with a white rim: a challenge's emblem. */
export function Emblem({ emblem, size }: { emblem: EmblemData; size: number }) {
  const gradient = useSvgId('e');
  const look = looks[emblem.theme];
  const height = size * 1.15;
  return (
    <View
      style={{ width: size, height }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={gradient} x1="0" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor={look.emblem[0]} />
            <Stop offset="1" stopColor={look.emblem[1]} />
          </LinearGradient>
        </Defs>
        <G>
          <Polygon points={OUTER} fill={palette.neutral0} fillOpacity={0.92} />
          <Polygon points={INNER} fill={`url(#${gradient})`} />
        </G>
      </Svg>
      <View style={[styles.fill, styles.center]}>
        {emblem.text ? (
          <Text
            allowFontScaling={false}
            style={[styles.emblemText, { fontSize: Math.round(size * 0.36) }]}
          >
            {emblem.text}
          </Text>
        ) : (
          <Icon
            name={emblemIconNames[emblem.icon]}
            color={palette.neutral0}
            size={Math.round(size * 0.4)}
            strokeWidth={2.2}
          />
        )}
      </View>
    </View>
  );
}

/** Plain hexagon with centred content, for finished medals and empty states. */
export function Hexagon({
  size,
  colors,
  children,
}: {
  size: number;
  colors: readonly [string, string];
  children?: React.ReactNode;
}) {
  const gradient = useSvgId('h');
  const height = size * 1.15;
  return (
    <View style={{ width: size, height }}>
      <Svg width={size} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={gradient} x1="0" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Polygon points={OUTER} fill={`url(#${gradient})`} />
      </Svg>
      <View style={[styles.fill, styles.center]}>{children}</View>
    </View>
  );
}

const CONFETTI_COLORS = [palette.gold300, palette.gold500, palette.maroon500, '#C2416A', '#1F6B6B'];
const PIECES = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * Math.PI * 2;
  const distance = 110 + ((i * 37) % 90);
  return {
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? palette.gold300,
    dx: Math.cos(angle) * distance,
    dy: Math.sin(angle) * distance + 60,
    turns: `${(i * 67) % 540}deg`,
  };
});

/** A burst of confetti from the middle of the screen, each time `playKey` goes up. */
export function Confetti({ playKey }: { playKey: number }) {
  const reduceMotion = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(1));
  // Only bursts that happen while this screen is open play, not one from earlier.
  const [shownKey, setShownKey] = useState(playKey);

  useEffect(() => {
    if (playKey === shownKey || reduceMotion) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => finished && setShownKey(playKey));
  }, [playKey, shownKey, progress, reduceMotion]);

  if (reduceMotion || shownKey === playKey) return null;

  const opacity = progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });
  return (
    <View pointerEvents="none" style={styles.confetti} accessibilityElementsHidden>
      {PIECES.map((piece, i) => (
        <Animated.View
          key={i}
          style={[
            styles.piece,
            {
              backgroundColor: piece.color,
              opacity,
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, piece.dx],
                  }),
                },
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, piece.dy],
                  }),
                },
                {
                  rotate: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', piece.turns],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  emblemText: { color: palette.neutral0, fontWeight: typography.weight.heavy, letterSpacing: -0.5 },
  confetti: { position: 'absolute', top: '40%', left: '50%', zIndex: 30 },
  piece: { position: 'absolute', width: 8, height: 12, borderRadius: 2 },
});
