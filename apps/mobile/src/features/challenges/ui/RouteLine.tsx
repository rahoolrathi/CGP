import { palette } from '@cgb/ui-tokens';
import { I18nManager } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';

const WIDTH = 360;
const HEIGHT = 92;
const CONTROL: [number, number][] = [
  [18, 62],
  [110, -16],
  [250, 116],
  [342, 28],
];

/** A stylised coast line, sampled so distance along it maps to kilometres. */
const curve = (() => {
  const at = (t: number): [number, number] => {
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    const axis = (j: 0 | 1) => k.reduce((sum, w, i) => sum + w * (CONTROL[i]?.[j] ?? 0), 0);
    return [axis(0), axis(1)];
  };
  const points = Array.from({ length: 81 }, (_, i) => at(i / 80));
  const lengths = [0];
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1] ?? [0, 0];
    const [x1, y1] = points[i] ?? [0, 0];
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(x1 - x0, y1 - y0));
  }
  const total = lengths[lengths.length - 1] ?? 1;
  const pointAt = (share: number): [number, number] => {
    const target = Math.min(Math.max(share, 0), 1) * total;
    const i = Math.max(
      1,
      lengths.findIndex((l) => l >= target),
    );
    const [x0, y0] = points[i - 1] ?? [0, 0];
    const [x1, y1] = points[i] ?? [0, 0];
    const l0 = lengths[i - 1] ?? 0;
    const r = (target - l0) / ((lengths[i] ?? l0) - l0 || 1);
    return [x0 + (x1 - x0) * r, y0 + (y1 - y0) * r];
  };
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return { d, pointAt, total };
})();

interface RouteLineProps {
  doneKm: number;
  targetKm: number;
  stops: { name: string; km: number }[];
  nextStop: { name: string; km: number } | null;
  accessibilityLabel: string;
}

/** The team's walk drawn as a line with stops, filled up to where everyone has got to. */
export function RouteLine({
  doneKm,
  targetKm,
  stops,
  nextStop,
  accessibilityLabel,
}: RouteLineProps) {
  const { colors } = useTheme();
  const share = Math.min(doneKm / targetKm, 1);
  const [hx, hy] = curve.pointAt(share);
  const next = nextStop ? curve.pointAt(nextStop.km / targetKm) : null;
  return (
    <Svg
      width="100%"
      height={HEIGHT}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      // The route reads start to end in the reading direction.
      style={I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined}
    >
      <Path
        d={curve.d}
        stroke={colors.surfaceMuted}
        strokeWidth={8}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d={curve.d}
        stroke="#1F6B6B"
        strokeWidth={8}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${(share * curve.total).toFixed(1)} ${curve.total.toFixed(1)}`}
      />
      {stops
        .filter((stop) => stop.km < targetKm)
        .map((stop) => {
          const [x, y] = curve.pointAt(stop.km / targetKm);
          return (
            <Circle
              key={stop.name}
              cx={x}
              cy={y}
              r={5}
              fill={colors.surface}
              stroke={stop.km <= doneKm ? '#1F6B6B' : colors.border}
              strokeWidth={2.5}
            />
          );
        })}
      <Circle
        cx={hx}
        cy={hy}
        r={9}
        fill={palette.gold500}
        stroke={colors.surface}
        strokeWidth={3}
      />
      {next && nextStop && !I18nManager.isRTL && (
        <SvgText
          x={next[0]}
          y={next[1] + 22}
          textAnchor="middle"
          fontSize={11}
          fontWeight="700"
          fill={colors.textSecondary}
        >
          {nextStop.name}
        </SvgText>
      )}
    </Svg>
  );
}
