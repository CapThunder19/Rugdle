"use client";

import { useId } from "react";
import type { Outcome } from "@/lib/features";

const W = 640;
const H = 260;
const PAD = { l: 8, r: 56, t: 14, b: 10 };
const VOL_H = 46;
const SNAPSHOT = 48;

const COLORS: Record<Outcome, string> = { rocket: "var(--rocket)", rug: "var(--rug)", neither: "var(--neither)" };

type Props = {
  series: number[]; // relative to T0 price
  volume: number[];
  totalHours: number; // 48 while playing, 216 after the reveal
  outcome?: Outcome;
};

/** Log-scale price line with volume bars. The part after hour 48 draws itself on reveal. */
export function Chart({ series, volume, totalHours, outcome }: Props) {
  const clipId = useId();
  const revealed = outcome !== undefined && series.length > SNAPSHOT;
  const priceH = H - PAD.t - PAD.b - VOL_H - 8;

  const values = series.filter((v) => v > 0);
  let lo = Math.log(Math.min(...values, revealed ? 0.1 : 0.5));
  let hi = Math.log(Math.max(...values, revealed ? 2 : 1.5));
  const span = hi - lo || 1;
  lo -= span * 0.06;
  hi += span * 0.06;

  const x = (h: number) => PAD.l + (h / (totalHours - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (Math.log(Math.max(v, 1e-9)) - lo) / (hi - lo)) * priceH;

  const path = (from: number, to: number) =>
    series
      .slice(from, to)
      .map((v, i) => `${i === 0 ? "M" : "L"}${x(from + i).toFixed(1)},${y(v).toFixed(1)}`)
      .join("");

  const maxVol = Math.max(...volume, 1);
  const barW = Math.max(1, (W - PAD.l - PAD.r) / totalHours - 1);
  const volTop = H - PAD.b - VOL_H;

  const guide = (v: number, label: string, color: string) => (
    <g key={label}>
      <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke={color} strokeDasharray="3 4" strokeWidth={1} opacity={0.55} />
      <text x={W - PAD.r + 6} y={y(v) + 4} fill={color} fontSize={11}>
        {label}
      </text>
    </g>
  );

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Price chart relative to the 48 hour price">
      <defs>
        <clipPath id={clipId}>
          <rect x={x(SNAPSHOT - 1)} y={0} width={W} height={H} className={revealed ? "chart-wipe" : undefined} />
        </clipPath>
      </defs>

      {volume.slice(0, totalHours).map((v, h) => (
        <rect
          key={h}
          x={x(h) - barW / 2}
          y={volTop + VOL_H - (v / maxVol) * VOL_H}
          width={barW}
          height={(v / maxVol) * VOL_H}
          fill={h < SNAPSHOT ? "var(--muted)" : outcome ? COLORS[outcome] : "var(--muted)"}
          opacity={h < SNAPSHOT ? 0.35 : 0.3}
          clipPath={h >= SNAPSHOT ? `url(#${clipId})` : undefined}
        />
      ))}

      {guide(1, "48h price", "var(--muted)")}
      {revealed && guide(2, "2x", COLORS.rocket)}
      {revealed && guide(0.1, "−90%", COLORS.rug)}

      <line x1={x(SNAPSHOT - 1)} x2={x(SNAPSHOT - 1)} y1={PAD.t} y2={H - PAD.b} stroke="var(--fg)" strokeWidth={1} opacity={0.35} />
      <text
        x={x(SNAPSHOT - 1) + (revealed ? 6 : -6)}
        y={PAD.t + 10}
        fill="var(--muted)"
        fontSize={11}
        textAnchor={revealed ? "start" : "end"}
      >
        {revealed ? "48h · the call" : "48h · you decide here"}
      </text>

      <path d={path(0, SNAPSHOT)} fill="none" stroke="var(--fg)" strokeWidth={2} strokeLinejoin="round" />
      {revealed && (
        <path
          d={path(SNAPSHOT - 1, series.length)}
          fill="none"
          stroke={COLORS[outcome]}
          strokeWidth={2}
          strokeLinejoin="round"
          clipPath={`url(#${clipId})`}
        />
      )}
      <circle cx={x(SNAPSHOT - 1)} cy={y(series[SNAPSHOT - 1] ?? 1)} r={3.5} fill="var(--fg)" />
    </svg>
  );
}
