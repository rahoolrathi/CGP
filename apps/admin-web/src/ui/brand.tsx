import { useId } from 'react';

/** The two steps of the app mark, in a 40 × 40 box (same paths as the mobile app). */
const STEP_LEFT =
  'M13 26.5c-2.2 0-3.3-1.6-3.3-4 0-3.7 1.7-8.5 4.6-8.5 1.8 0 2.4 1.7 2.4 3.3 0 3.2-1.6 5.6-1.6 7.5 0 1-.9 1.7-2.1 1.7Z';
const STEP_RIGHT =
  'M26.6 31c-1.2 0-2.1-.7-2.1-1.7 0-1.9-1.6-4.3-1.6-7.5 0-1.6.6-3.3 2.4-3.3 2.9 0 4.6 4.8 4.6 8.5 0 2.4-1.1 4-3.3 4Z';

export function BrandTile({ size = 40 }: { size?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`m${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#A8264D" />
          <stop offset="1" stopColor="#5E0E26" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#m${id})`} />
      <path d={STEP_LEFT} fill="#F1D58A" />
      <path d={STEP_RIGHT} fill="#C9A227" />
    </svg>
  );
}

/** CGB Steps logo: maroon tile with two gold steps, plus the wordmark. */
export function BrandMark({
  tone = 'light',
  size = 40,
}: {
  tone?: 'light' | 'dark';
  size?: number;
}) {
  return (
    <span
      className={`brand${tone === 'dark' ? ' brand--on-dark' : ''}`}
      role="img"
      aria-label="CGB Steps"
    >
      <BrandTile size={size} />
      <span className="brand__words" aria-hidden="true">
        <span className="brand__name">CGB</span>
        <span className="brand__sub">STEPS</span>
      </span>
    </span>
  );
}

/** The gold CGB coin. Decorative: always pair it with the amount as text. */
export function CoinIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true" focusable="false">
      <circle cx="13" cy="13" r="12" fill="#F1D58A" />
      <circle cx="13" cy="13" r="8.5" fill="none" stroke="#C9A227" strokeWidth="2" />
      <path
        d="M15.6 10.2a3.6 3.6 0 1 0 0 5.6"
        fill="none"
        stroke="#8C6F12"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CoinAmount({ value, prefix = '' }: { value: string; prefix?: string }) {
  return (
    <span className="coin-chip">
      <CoinIcon size={20} />
      {prefix}
      {value}
    </span>
  );
}
