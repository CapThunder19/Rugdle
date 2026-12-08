import { ImageResponse } from "next/og";
import { getDay, today } from "@/lib/server-data.ts";
import { SLOTS } from "@/lib/views.ts";

export const dynamic = "force-dynamic";

const COLORS = { rug: "#ff5468", rocket: "#2ad39b", neither: "#f3b63f" } as const;
const SIZE = 600;

/** Square chart image for Blinks. `reveal=1` draws the 7 days after the 48h mark too. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const day = Number(q.get("day") ?? today());
  const slot = Number(q.get("slot") ?? 0);
  const reveal = q.get("reveal") === "1";
  const token = day <= today() ? getDay(day)?.tokens[slot] : undefined;
  if (!token) return new Response("Not found", { status: 404 });

  const hours = reveal ? token.series.length : 48;
  const series = token.series.slice(0, hours);
  const logs = series.map((v) => Math.log(Math.max(v, 1e-9)));
  let lo = Math.min(...logs, Math.log(reveal ? 0.1 : 0.5));
  let hi = Math.max(...logs, Math.log(reveal ? 2 : 1.5));
  const pad = (hi - lo) * 0.08;
  lo -= pad;
  hi += pad;
  const left = 40;
  const right = SIZE - 40;
  const top = 150;
  const bottom = SIZE - 60;
  const x = (h: number) => left + (h / (hours - 1)) * (right - left);
  const y = (l: number) => top + (1 - (l - lo) / (hi - lo)) * (bottom - top);
  const path = (from: number, to: number) =>
    logs.slice(from, to).map((l, i) => `${i ? "L" : "M"}${x(from + i).toFixed(1)},${y(l).toFixed(1)}`).join("");
  const color = COLORS[token.outcome];

  return new ImageResponse(
    (
      <div style={{ width: SIZE, height: SIZE, display: "flex", flexDirection: "column", background: "#0a0c11", color: "#e9ecf3", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", padding: "36px 40px 0" }}>
          <div style={{ fontSize: 22, letterSpacing: 6, fontWeight: 800 }}>{`RUGDLE #${day}`}</div>
          <div style={{ fontSize: 40, fontWeight: 800, marginTop: 6 }}>
            {reveal ? `It was a ${token.outcome.toUpperCase()}` : `Token ${SLOTS[slot]}: rug or rocket?`}
          </div>
          <div style={{ fontSize: 20, color: "#8a93a8", marginTop: 4 }}>
            {reveal ? `$${token.symbol} · 48h snapshot + 7 days` : "48 hours after launch · name hidden"}
          </div>
        </div>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ position: "absolute", top: 0, left: 0 }}>
          <line x1={left} x2={right} y1={y(0)} y2={y(0)} stroke="#8a93a8" strokeDasharray="4 6" strokeWidth={1.5} />
          {reveal && <line x1={left} x2={right} y1={y(Math.log(2))} y2={y(Math.log(2))} stroke={COLORS.rocket} strokeDasharray="4 6" strokeWidth={1.5} />}
          {reveal && <line x1={left} x2={right} y1={y(Math.log(0.1))} y2={y(Math.log(0.1))} stroke={COLORS.rug} strokeDasharray="4 6" strokeWidth={1.5} />}
          <line x1={x(47)} x2={x(47)} y1={top} y2={bottom} stroke="#e9ecf3" strokeOpacity={0.3} strokeWidth={1.5} />
          <path d={path(0, 48)} fill="none" stroke="#e9ecf3" strokeWidth={4} strokeLinejoin="round" />
          {reveal && <path d={path(47, hours)} fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" />}
        </svg>
      </div>
    ),
    { width: SIZE, height: SIZE },
  );
}
