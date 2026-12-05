import { useEffect, useId, useRef, useState } from 'react';

interface Point {
  label: string;
  value: number;
}

/** Smooth area chart drawn at its real pixel size, with a hover marker. */
export function AreaChart({
  points,
  format,
  height = 240,
}: {
  points: Point[];
  format: (value: number) => string;
  height?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const rtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
  const pad = { top: 16, bottom: 28, side: 8 };
  const max = Math.max(1, ...points.map((p) => p.value)) * 1.15;
  const innerW = Math.max(0, width - pad.side * 2);
  const innerH = height - pad.top - pad.bottom;
  const step = points.length > 1 ? innerW / (points.length - 1) : 0;
  const xs = points.map((_, i) => {
    const x = pad.side + i * step;
    return rtl ? width - x : x;
  });
  const ys = points.map((p) => pad.top + innerH - (p.value / max) * innerH);

  let line = '';
  points.forEach((_, i) => {
    if (i === 0) {
      line = `M${xs[0]} ${ys[0]}`;
      return;
    }
    const cx = ((xs[i - 1] ?? 0) + (xs[i] ?? 0)) / 2;
    line += ` C${cx} ${ys[i - 1]} ${cx} ${ys[i]} ${xs[i]} ${ys[i]}`;
  });
  const baseline = pad.top + innerH;
  const area = points.length ? `${line} L${xs.at(-1)} ${baseline} L${xs[0]} ${baseline} Z` : '';
  const grid = [0.25, 0.5, 0.75, 1].map((f) => pad.top + innerH - f * innerH * (1 / 1.15));
  const labelEvery = width < 520 ? 4 : 2;

  return (
    <div
      ref={box}
      className="chart"
      style={{ height }}
      onMouseLeave={() => setHover(null)}
      onMouseMove={(e) => {
        if (!points.length || !width) return;
        const rect = e.currentTarget.getBoundingClientRect();
        let x = e.clientX - rect.left;
        if (rtl) x = width - x;
        setHover(
          Math.max(0, Math.min(points.length - 1, Math.round((x - pad.side) / (step || 1)))),
        );
      }}
    >
      {width > 0 && (
        <svg role="img" aria-label={points.map((p) => `${p.label}: ${format(p.value)}`).join(', ')}>
          <defs>
            <linearGradient id={`fill${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#A8264D" stopOpacity="0.28" />
              <stop offset="1" stopColor="#A8264D" stopOpacity="0" />
            </linearGradient>
          </defs>
          {grid.map((y) => (
            <line
              key={y}
              x1={pad.side}
              x2={width - pad.side}
              y1={y}
              y2={y}
              stroke="var(--color-border)"
              strokeDasharray="3 5"
            />
          ))}
          <path d={area} fill={`url(#fill${id})`} />
          <path
            d={line}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {points.map((p, i) =>
            i % labelEvery === (points.length - 1) % labelEvery ? (
              <text
                key={p.label}
                x={xs[i]}
                y={height - 6}
                textAnchor="middle"
                fontSize="12"
                fill="var(--color-text-secondary)"
              >
                {p.label}
              </text>
            ) : null,
          )}
          {hover !== null && (
            <>
              <line
                x1={xs[hover]}
                x2={xs[hover]}
                y1={pad.top}
                y2={baseline}
                stroke="var(--color-primary)"
                strokeOpacity="0.3"
              />
              <circle
                cx={xs[hover]}
                cy={ys[hover]}
                r="6"
                fill="var(--color-surface)"
                stroke="var(--color-primary)"
                strokeWidth="3"
              />
            </>
          )}
        </svg>
      )}
      {hover !== null && points[hover] && (
        <div className="chart__tip" style={{ left: xs[hover], top: ys[hover] }}>
          {points[hover].label} · {format(points[hover].value)}
        </div>
      )}
    </div>
  );
}
