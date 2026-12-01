import type { Dashboard } from '@/lib/types';
import { CAPACITY } from '@/lib/utils';

/** Stacked bars: occupied (red) below free (green outline), drawn to one 0–24 scale. Today is ringed in signal yellow. */
export function OccupancyChart({ series }: { series: Dashboard['history'] }) {
  const W = 640, H = 250, padL = 30, padR = 6, padT = 10, padB = 42;
  const ih = H - padT - padB, iw = W - padL - padR;
  const y = (v: number) => padT + ih - (v / CAPACITY) * ih;
  const bw = iw / series.length, barW = Math.min(46, bw * 0.56);
  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[420px]" role="img" data-testid="occupancy-chart"
        aria-label={`Occupied storage slots per day, oldest first: ${series.map((d) => d.occupied).join(', ')} of ${CAPACITY}`}>
        {[0, 6, 12, 18, 24].map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="hsl(var(--border))" strokeDasharray={t ? '3 4' : undefined} />
            <text x={padL - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="hsl(var(--muted-foreground))">{t}</text>
          </g>
        ))}
        {series.map((d, i) => {
          const cx = padL + bw * i + bw / 2, x = cx - barW / 2;
          const day = new Date(`${d.date}T12:00:00`);
          return (
            <g key={d.date}>
              <rect x={x} y={y(CAPACITY)} width={barW} height={Math.max(0, y(d.occupied) - y(CAPACITY) - 2)} rx="4" fill="hsl(var(--free) / 0.18)" stroke="hsl(var(--free) / 0.45)" />
              <rect x={x} y={y(d.occupied)} width={barW} height={y(0) - y(d.occupied)} rx="4" fill="hsl(var(--occ))" opacity={d.live ? 1 : 0.78} />
              {d.live && <rect x={x - 3} y={y(CAPACITY) - 3} width={barW + 6} height={y(0) - y(CAPACITY) + 6} rx="6" fill="none" stroke="hsl(var(--signal))" strokeWidth="2" />}
              {d.occupied >= 2 && <text x={cx} y={y(d.occupied) + 16} textAnchor="middle" fontSize="12" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#fff">{d.occupied}</text>}
              {d.free >= 2 && <text x={cx} y={y(CAPACITY) + 16} textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="hsl(var(--free-fg))">{d.free}</text>}
              <text x={cx} y={H - padB + 18} textAnchor="middle" fontSize="11" fontWeight={d.live ? 600 : 400} fill={d.live ? 'hsl(var(--foreground))' : 'hsl(var(--muted-foreground))'}>
                {d.live ? 'Today' : day.toLocaleDateString(undefined, { weekday: 'short' })}
              </text>
              <text x={cx} y={H - padB + 33} textAnchor="middle" fontSize="10" fill="hsl(var(--muted-foreground))">
                {d.live ? 'live' : day.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function Sparkline({ values, tone }: { values: number[]; tone: 'occ' | 'free' }) {
  if (values.length < 2) return null;
  const w = 96, h = 32;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 4) + 2, h - 3 - (v / CAPACITY) * (h - 6)]);
  const line = pts.map((p) => p.join(',')).join(' ');
  const stroke = tone === 'occ' ? 'hsl(var(--occ))' : 'hsl(var(--free))';
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-24 shrink-0" aria-hidden="true">
      <polygon points={`2,${h} ${line} ${w - 2},${h}`} fill={stroke} opacity="0.12" />
      <polyline points={line} fill="none" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="2.75" fill={stroke} />
    </svg>
  );
}
