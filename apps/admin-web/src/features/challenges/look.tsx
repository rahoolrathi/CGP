import { useId, type CSSProperties } from 'react';
import type { TFunction } from 'i18next';
import { Icon } from '../../ui/Icon';
import type { AdminChallenge, ChallengeInput } from './challengesApi';

type Theme = ChallengeInput['theme'];

/** Same colours as the app's challenge cards. */
export const looks: Record<
  Theme,
  { banner: [string, string]; emblem: [string, string]; tag: string }
> = {
  maroon: { banner: ['#A8264D', '#5E0E26'], emblem: ['#C2416A', '#7A1230'], tag: '#F1D58A' },
  teal: { banner: ['#2F8A8A', '#164545'], emblem: ['#3FA0A0', '#1D5A5A'], tag: '#CDEBEB' },
  gold: { banner: ['#C9A227', '#7A5E0C'], emblem: ['#E7C766', '#A8851A'], tag: '#FFF3CF' },
};

export const bannerStyle = (theme: Theme) =>
  ({
    '--banner-a': looks[theme].banner[0],
    '--banner-b': looks[theme].banner[1],
    '--banner-tag': looks[theme].tag,
  }) as CSSProperties;

const OUTER = '50,0 93.3,25 93.3,75 50,100 6.7,75 6.7,25';
const INNER = '50,6 88.1,28 88.1,72 50,94 11.9,72 11.9,28';

/** Hexagon emblem with a white rim, as in the app. */
export function Emblem({
  theme,
  icon,
  text,
  size = 76,
}: {
  theme: Theme;
  icon: ChallengeInput['icon'];
  text: string | null;
  size?: number;
}) {
  const id = `e${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const look = looks[theme];
  const height = size * 1.15;
  return (
    <span className="emblem" style={{ width: size, height }} aria-hidden="true">
      <svg width={size} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor={look.emblem[0]} />
            <stop offset="1" stopColor={look.emblem[1]} />
          </linearGradient>
        </defs>
        <polygon points={OUTER} fill="#fff" fillOpacity="0.92" />
        <polygon points={INNER} fill={`url(#${id})`} />
      </svg>
      <span className="emblem__face" style={{ fontSize: Math.round(size * 0.34) }}>
        {text ? text : <Icon name={icon} size={Math.round(size * 0.4)} strokeWidth={2.2} />}
      </span>
    </span>
  );
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function qatarToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Qatar' }).format(new Date());
}

/** "15 days left", "Starts tomorrow", "Ended"… (the app's own wording). */
export function timeLabel(c: Pick<AdminChallenge, 'status' | 'startsOn' | 'endsOn'>, t: TFunction) {
  const today = qatarToday();
  if (c.status === 'finished') return t('challenges.time.ended');
  const toStart = daysBetween(today, c.startsOn);
  if (toStart > 0) return t('challenges.time.startsIn', { count: toStart });
  const left = daysBetween(today, c.endsOn);
  return left <= 0 ? t('challenges.time.lastDay') : t('challenges.time.left', { count: left });
}
