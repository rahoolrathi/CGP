import { palette } from '@cgb/ui-tokens';
import { StyleSheet } from 'react-native';
import Svg, {
  Defs,
  G,
  LinearGradient,
  Mask,
  Path,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

/**
 * Maroon brand surface with a faint eight-point star lattice that fades out toward the bottom.
 * Fills its parent; the parent sets the size.
 */
export function BrandBackdrop({
  id = 'brand',
  stops = ['#B3294F', palette.maroon500, '#3E0818'],
  lattice = 'rgba(241,213,138,0.12)',
}: {
  id?: string;
  /** Radial gradient from the top corner outward. */
  stops?: readonly [string, string, string];
  /** Stroke colour of the star lattice. */
  lattice?: string;
}) {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      viewBox="0 0 390 400"
      preserveAspectRatio="xMidYMid slice"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <RadialGradient id={`${id}-bg`} cx="80%" cy="0%" rx="120%" ry="100%" fx="80%" fy="0%">
          <Stop offset="0" stopColor={stops[0]} />
          <Stop offset="0.42" stopColor={stops[1]} />
          <Stop offset="1" stopColor={stops[2]} />
        </RadialGradient>
        <Pattern id={`${id}-star`} width="56" height="56" patternUnits="userSpaceOnUse">
          <G fill="none" strokeWidth={1}>
            <Path d="M28 14 L32 24 L42 28 L32 32 L28 42 L24 32 L14 28 L24 24 Z" stroke={lattice} />
            <Rect
              x="20"
              y="20"
              width="16"
              height="16"
              stroke={lattice}
              strokeOpacity={0.7}
              transform="rotate(45 28 28)"
            />
          </G>
        </Pattern>
        <LinearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        <Mask id={`${id}-mask`}>
          <Rect width="390" height="400" fill={`url(#${id}-fade)`} />
        </Mask>
      </Defs>
      <Rect width="390" height="400" fill={`url(#${id}-bg)`} />
      <Rect width="390" height="400" fill={`url(#${id}-star)`} mask={`url(#${id}-mask)`} />
    </Svg>
  );
}
