import { palette, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../shared/useReduceMotion';

const VB_W = 160;
const VB_H = 270;
const BOTTLE =
  'M62 10h36a4 4 0 0 1 4 4v14a6 6 0 0 0 3 5c18 12 29 30 29 52v150a20 20 0 0 1-20 20H46a20 20 0 0 1-20-20V85c0-22 11-40 29-52a6 6 0 0 0 3-5V14a4 4 0 0 1 4-4z';
const WAVE = 'M0 12 Q20 4 40 12 T80 12 T120 12 T160 12 T200 12 T240 12 T280 12 T320 12 V24 H0 Z';

interface BottleProps {
  /** 0..1 */
  fill: number;
  /** Changes for every drink added; plays a falling drop. */
  drop: number;
  /** Solid colour behind the bottle, used to mask the water to the bottle shape. */
  background: string;
  label: string;
  width?: number;
}

/** Water bottle that fills with a moving wave. Masked by painting around the bottle shape. */
export function Bottle({ fill, drop, background, label, width = 150 }: BottleProps) {
  const reduceMotion = useReduceMotion();
  const s = width / VB_W;
  const height = VB_H * s;
  const share = Math.min(Math.max(fill, 0), 1);
  const levelFor = (f: number) => (f <= 0 ? 262 : 252 - f * 200 - 14) * s;
  const [level] = useState(() => new Animated.Value(levelFor(share)));
  const [waveA] = useState(() => new Animated.Value(0));
  const [waveB] = useState(() => new Animated.Value(0));
  const [fall] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const to = (share <= 0 ? 262 : 252 - share * 200 - 14) * s;
    if (reduceMotion) {
      level.setValue(to);
      return;
    }
    Animated.spring(level, {
      toValue: to,
      useNativeDriver: true,
      damping: 14,
      stiffness: 70,
    }).start();
  }, [share, s, level, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) return;
    const loopOf = (v: Animated.Value, ms: number) =>
      Animated.loop(
        Animated.timing(v, {
          toValue: 1,
          duration: ms,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
    const a = loopOf(waveA, 3200);
    const b = loopOf(waveB, 4600);
    a.start();
    b.start();
    return () => {
      a.stop();
      b.stop();
    };
  }, [waveA, waveB, reduceMotion]);

  useEffect(() => {
    if (!drop || reduceMotion) return;
    fall.setValue(0);
    Animated.timing(fall, {
      toValue: 1,
      duration: 650,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [drop, fall, reduceMotion]);

  const waveW = width * 2;
  const waveH = 24 * s;
  const light = share > 0.45;

  return (
    <View style={{ width, height }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
        <Animated.View
          style={[styles.water, { width, height: height + 40, transform: [{ translateY: level }] }]}
        >
          <Animated.View
            style={{
              position: 'absolute',
              top: 0,
              width: waveW,
              opacity: 0.7,
              transform: [
                { translateX: waveB.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }) },
              ],
            }}
          >
            <Svg width={waveW} height={waveH} viewBox="0 0 320 24" preserveAspectRatio="none">
              <Path d={WAVE} fill={palette.water300} />
            </Svg>
          </Animated.View>
          <Animated.View
            style={{
              position: 'absolute',
              top: 4 * s,
              width: waveW,
              transform: [
                { translateX: waveA.interpolate({ inputRange: [0, 1], outputRange: [0, -width] }) },
              ],
            }}
          >
            <Svg width={waveW} height={waveH} viewBox="0 0 320 24" preserveAspectRatio="none">
              <Path d={WAVE} fill={palette.water400} />
            </Svg>
          </Animated.View>
          <Svg
            style={{ position: 'absolute', top: 4 * s + waveH - 1 }}
            width={width}
            height={height}
          >
            <Defs>
              <LinearGradient id="waterBody" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={palette.water400} />
                <Stop offset="0.6" stopColor={palette.water500} />
              </LinearGradient>
            </Defs>
            <Rect width={width} height={height} fill="url(#waterBody)" />
          </Svg>
        </Animated.View>
      </View>

      <Svg
        style={StyleSheet.absoluteFill}
        width={width}
        height={height}
        viewBox={`0 0 ${VB_W} ${VB_H}`}
      >
        <Defs>
          <LinearGradient id="glass" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="0.18" stopColor="#FFFFFF" stopOpacity={0.55} />
            <Stop offset="0.3" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {/* Paint everything outside the bottle with the card colour: that clips the water. */}
        <Path
          d={`M-2 -2H${VB_W + 2}V${VB_H + 2}H-2Z ${BOTTLE}`}
          fill={background}
          fillRule="evenodd"
        />
        <Rect x="30" y="60" width="100" height="190" fill="url(#glass)" />
        <Path d={BOTTLE} fill="none" stroke={palette.water300} strokeWidth={2} />
        <Rect x="58" y="0" width="44" height="16" rx="5" fill={palette.water500} />
        <Path
          d="M134 104h8M134 152h8M134 200h8"
          stroke={palette.water300}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </Svg>

      {drop > 0 && !reduceMotion ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.drop,
            {
              left: width / 2 - 10,
              opacity: fall.interpolate({
                inputRange: [0, 0.2, 0.9, 1],
                outputRange: [0, 1, 1, 0],
              }),
              transform: [
                {
                  translateY: fall.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-10 * s, 130 * s],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={20} height={26} viewBox="0 0 24 30">
            <Path d="M12 2s9 11 9 17a9 9 0 0 1-18 0c0-6 9-17 9-17Z" fill={palette.water500} />
          </Svg>
        </Animated.View>
      ) : null}

      <View pointerEvents="none" style={[styles.center, { top: 128 * s }]}>
        <Text
          style={[
            styles.pct,
            {
              color: light ? '#FFFFFF' : palette.water700,
              textShadowColor: light ? 'rgba(0,0,0,0.25)' : 'transparent',
            },
          ]}
        >
          {`${Math.round(fill * 100)}%`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  water: { position: 'absolute', left: 0, top: 0 },
  drop: { position: 'absolute', top: 20 },
  center: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pct: {
    fontSize: 32,
    fontWeight: typography.weight.heavy,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
  },
});
