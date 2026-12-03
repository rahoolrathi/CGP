import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { Icon } from '../../../shared/ui/Icon';
import type { BadgeCategory, BadgeIcon, BadgeTier } from '../data';

type Tone = BadgeTier | 'locked';

interface ToneColors {
  rim: [string, string, string, string];
  face: [string, string, string];
  edge: [string, string];
  ribbon: [string, string];
  ink: string;
}

const TONES: Record<Tone, ToneColors> = {
  gold: {
    rim: ['#FFF3C4', '#E7C766', '#B08A1A', '#F7E3A1'],
    face: ['#FBE7A6', '#D9B23A', '#9C7A12'],
    edge: ['#8C6F12', '#F7E3A1'],
    ribbon: ['#8A1538', '#6B1030'],
    ink: '#5E4708',
  },
  silver: {
    rim: ['#FFFFFF', '#D4D7DB', '#8D939A', '#EEF0F2'],
    face: ['#F4F5F7', '#B9BEC4', '#80868D'],
    edge: ['#6E747B', '#FFFFFF'],
    ribbon: ['#1F4E79', '#163A5C'],
    ink: '#2F353B',
  },
  bronze: {
    rim: ['#F6D3B3', '#C98A58', '#7E4A24', '#E9B98F'],
    face: ['#E8B184', '#B8743F', '#7E4A24'],
    edge: ['#6B3B19', '#F1C9A5'],
    ribbon: ['#8A1538', '#5E0E26'],
    ink: '#FFFFFF',
  },
  special: {
    rim: ['#F3D3DE', '#C2416A', '#5E0E26', '#E79AB2'],
    face: ['#D45A80', '#A8234B', '#5E0E26'],
    edge: ['#4A0A1D', '#F3D3DE'],
    ribbon: ['#C9A227', '#8C6F12'],
    ink: '#FFFFFF',
  },
  locked: {
    rim: ['#FAFAF9', '#E2DFDD', '#B9B4B1', '#EFEDEC'],
    face: ['#EEECEB', '#D6D2CF', '#BDB8B5'],
    edge: ['#A9A4A2', '#F7F6F5'],
    ribbon: ['#C7C3C1', '#A9A4A2'],
    ink: '#8A8482',
  },
};

const point = (r: number, a: number) =>
  `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
const angle = (i: number, n: number) => (i / n) * Math.PI * 2 - Math.PI / 2;

/** One outline per badge type, on a 100 × 120 canvas centred at (50, 50). */
const SHAPES: Record<BadgeCategory, string> = {
  // A coin with a scalloped edge.
  steps: (() => {
    const n = 22;
    let d = `M${point(41, angle(0, n))} `;
    for (let i = 0; i < n; i++) {
      d += `Q${point(47, angle(i + 0.5, n))} ${point(41, angle(i + 1, n))} `;
    }
    return `${d}Z`;
  })(),
  streaks: 'M50 4 L85 15 Q87 16 87 19 V46 C87 70 71 86 50 96 C29 86 13 70 13 46 V19 Q13 16 15 15 Z',
  // A ten-point star.
  challenges: `${Array.from({ length: 20 }, (_, i) => `${i ? 'L' : 'M'}${point(i % 2 ? 37 : 47, angle(i, 20))}`).join(' ')} Z`,
  // An octagon crest.
  kudos: `${Array.from({ length: 8 }, (_, i) => `${i ? 'L' : 'M'}${point(44, angle(i, 8) + Math.PI / 8)}`).join(' ')} Z`,
};

const RIBBON_LEFT = 'M31 66 L17 114 L31 106 L39 117 L49 76 Z';
const RIBBON_RIGHT = 'M69 66 L83 114 L69 106 L61 117 L51 76 Z';

/**
 * A medal: metal rim in the badge type's shape, a polished face with the icon stamped in,
 * and two ribbon tails in the tier's colours. Locked badges are drawn in grey.
 * Decorative: the caller labels it.
 */
export function MedalArt({
  category,
  tier,
  icon,
  locked,
  size,
}: {
  category: BadgeCategory;
  tier: BadgeTier;
  icon: BadgeIcon;
  locked: boolean;
  /** Width in dp; the height is 1.2 times this. */
  size: number;
}) {
  // useId gives characters SVG ids may not contain.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const tone = TONES[locked ? 'locked' : tier];
  const shape = SHAPES[category];
  const scale = size / 100;
  const iconSize = 27 * scale;
  const iconTop = 50 * scale - iconSize / 2;
  const iconLeft = 50 * scale - iconSize / 2;

  return (
    <View
      style={{ width: size, height: size * 1.2 }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size * 1.2} viewBox="0 0 100 120">
        <Defs>
          <LinearGradient id={`rim${uid}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={tone.rim[0]} />
            <Stop offset="0.35" stopColor={tone.rim[1]} />
            <Stop offset="0.7" stopColor={tone.rim[2]} />
            <Stop offset="1" stopColor={tone.rim[3]} />
          </LinearGradient>
          <RadialGradient id={`face${uid}`} cx="38%" cy="32%" r="80%">
            <Stop offset="0" stopColor={tone.face[0]} />
            <Stop offset="0.55" stopColor={tone.face[1]} />
            <Stop offset="1" stopColor={tone.face[2]} />
          </RadialGradient>
          <LinearGradient id={`edge${uid}`} x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor={tone.edge[0]} />
            <Stop offset="1" stopColor={tone.edge[1]} />
          </LinearGradient>
        </Defs>
        <Path d={RIBBON_LEFT} fill={tone.ribbon[0]} />
        <Path d={RIBBON_RIGHT} fill={tone.ribbon[1]} />
        <Path d={shape} fill="rgba(0,0,0,0.18)" translateY={2.5} />
        <Path d={shape} fill={`url(#rim${uid})`} />
        <Path d={shape} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={1} />
        <Circle cx={50} cy={50} r={29.5} fill={`url(#edge${uid})`} />
        <Circle cx={50} cy={50} r={27} fill={`url(#face${uid})`} />
        <Circle
          cx={50}
          cy={50}
          r={22.5}
          fill="none"
          stroke="rgba(255,255,255,0.4)"
          strokeWidth={0.8}
          strokeDasharray="1.6 2.2"
        />
        <Ellipse
          cx={41}
          cy={31}
          rx={17}
          ry={7}
          fill="rgba(255,255,255,0.28)"
          rotation={-24}
          origin="41, 31"
        />
      </Svg>
      {/* The icon twice: a soft shadow, then the stamp. */}
      <View style={[styles.icon, { top: iconTop + scale, left: iconLeft + scale * 0.5 }]}>
        <Icon name={icon} color="rgba(0,0,0,0.28)" size={iconSize} strokeWidth={2.3} />
      </View>
      <View style={[styles.icon, { top: iconTop, left: iconLeft }]}>
        <Icon name={icon} color={tone.ink} size={iconSize} strokeWidth={2.3} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { position: 'absolute' },
});
