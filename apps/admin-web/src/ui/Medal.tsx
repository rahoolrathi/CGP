import { useId } from 'react';
import { Icon, type IconName } from './Icon';

/** Same medal as the mobile app: rim in the badge type's shape, polished face, ribbon tails. */
type Tone = 'gold' | 'silver' | 'bronze' | 'special';

const TONES: Record<
  Tone,
  {
    rim: [string, string, string, string];
    face: [string, string, string];
    edge: [string, string];
    ribbon: [string, string];
    ink: string;
  }
> = {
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
};

const point = (r: number, a: number) =>
  `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
const angle = (i: number, n: number) => (i / n) * Math.PI * 2 - Math.PI / 2;

const SHAPES: Record<string, string> = {
  steps: (() => {
    const n = 22;
    let d = `M${point(41, angle(0, n))} `;
    for (let i = 0; i < n; i++)
      d += `Q${point(47, angle(i + 0.5, n))} ${point(41, angle(i + 1, n))} `;
    return `${d}Z`;
  })(),
  streaks: 'M50 4 L85 15 Q87 16 87 19 V46 C87 70 71 86 50 96 C29 86 13 70 13 46 V19 Q13 16 15 15 Z',
  challenges: `${Array.from({ length: 20 }, (_, i) => `${i ? 'L' : 'M'}${point(i % 2 ? 37 : 47, angle(i, 20))}`).join(' ')} Z`,
  kudos: `${Array.from({ length: 8 }, (_, i) => `${i ? 'L' : 'M'}${point(44, angle(i, 8) + Math.PI / 8)}`).join(' ')} Z`,
};

const RIBBON_LEFT = 'M31 66 L17 114 L31 106 L39 117 L49 76 Z';
const RIBBON_RIGHT = 'M69 66 L83 114 L69 106 L61 117 L51 76 Z';

const isTone = (tier: string): tier is Tone => tier in TONES;

export function Medal({
  category,
  tier,
  icon,
  size = 96,
}: {
  category: string;
  tier: string;
  icon: IconName;
  size?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const tone = TONES[isTone(tier) ? tier : 'bronze'];
  const shape = SHAPES[category] ?? SHAPES.steps;
  const iconSize = size * 0.27;

  return (
    <span
      className="medal"
      style={{ position: 'relative', display: 'inline-block', width: size, height: size * 1.2 }}
      aria-hidden="true"
    >
      <svg width={size} height={size * 1.2} viewBox="0 0 100 120">
        <defs>
          <linearGradient id={`rim${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={tone.rim[0]} />
            <stop offset="0.35" stopColor={tone.rim[1]} />
            <stop offset="0.7" stopColor={tone.rim[2]} />
            <stop offset="1" stopColor={tone.rim[3]} />
          </linearGradient>
          <radialGradient id={`face${uid}`} cx="38%" cy="32%" r="80%">
            <stop offset="0" stopColor={tone.face[0]} />
            <stop offset="0.55" stopColor={tone.face[1]} />
            <stop offset="1" stopColor={tone.face[2]} />
          </radialGradient>
          <linearGradient id={`edge${uid}`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor={tone.edge[0]} />
            <stop offset="1" stopColor={tone.edge[1]} />
          </linearGradient>
        </defs>
        <path d={RIBBON_LEFT} fill={tone.ribbon[0]} />
        <path d={RIBBON_RIGHT} fill={tone.ribbon[1]} />
        <path d={shape} fill="rgba(0,0,0,0.18)" transform="translate(0 2.5)" />
        <path d={shape} fill={`url(#rim${uid})`} />
        <path d={shape} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
        <circle cx="50" cy="50" r="29.5" fill={`url(#edge${uid})`} />
        <circle cx="50" cy="50" r="27" fill={`url(#face${uid})`} />
        <circle
          cx="50"
          cy="50"
          r="22.5"
          fill="none"
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="0.8"
          strokeDasharray="1.6 2.2"
        />
        <ellipse
          cx="41"
          cy="31"
          rx="17"
          ry="7"
          fill="rgba(255,255,255,0.28)"
          transform="rotate(-24 41 31)"
        />
      </svg>
      <span
        style={{
          position: 'absolute',
          top: size * 0.5 - iconSize / 2,
          left: size * 0.5 - iconSize / 2,
          color: tone.ink,
          filter: 'drop-shadow(0 1px 0 rgba(0,0,0,0.25))',
          display: 'flex',
        }}
      >
        <Icon name={icon} size={iconSize} strokeWidth={2.3} />
      </span>
    </span>
  );
}
