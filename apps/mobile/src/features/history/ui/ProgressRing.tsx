import type { ReactNode } from 'react';
import { StyleSheet, View, type ColorValue } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

interface ProgressRingProps {
  size: number;
  stroke: number;
  /** 0..1 */
  progress: number;
  track: ColorValue;
  color: ColorValue;
  /** Fills the inside of the ring, e.g. a day that reached its goal. */
  fill?: ColorValue;
  children?: ReactNode;
}

/** Circular progress, starting at 12 o'clock. Draws no arc at 0, so no stray cap dot. */
export function ProgressRing({
  size,
  stroke,
  progress,
  track,
  color,
  fill,
  children,
}: ProgressRingProps) {
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const share = Math.min(Math.max(progress, 0), 1);
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={styles.ring}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={track}
          strokeWidth={stroke}
          fill={fill ?? 'none'}
        />
        {share > 0 && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${length * share} ${length}`}
          />
        )}
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { transform: [{ rotate: '-90deg' }] },
  center: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
