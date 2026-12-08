/**
 * Turns raw CoinGecko history into Rugdle's game data:
 *  - a single hourly price series per token (stitched across launchpad + graduation pools)
 *  - features measured strictly BEFORE the snapshot time T0 (no look-ahead)
 *  - an outcome label measured over the 7 days AFTER T0
 * Pure functions only, shared by the dataset build script and the live Twins API.
 */
import type { Candle, HolderPoint } from "./coingecko.ts";

export const SNAPSHOT_HOURS = 48;
export const WINDOW_HOURS = 168;
const H = 3600;

export type Outcome = "rocket" | "rug" | "neither";

/** Exact game rules, also printed in the README and in the app. */
export const RULES = {
  rocketMultiple: 2, // hourly close reaches 2x the T0 price
  rugDrop: 0.1, // hourly close falls to 10% of the T0 price or less (-90%)
  rugStaysBelow: 0.15, // and the final price is still at or below 15% of the T0 price
} as const;

export const FEATURE_KEYS = [
  "mcapLog", // log10 market cap at T0
  "ret24", // log return from hour 24 to hour 48
  "fromPeak", // log of T0 price / highest close in the first 48h (<= 0)
  "volatility", // stdev of hourly log returns, hours 24-48
  "volumeLog", // log10 total USD volume in the first 48h
  "volumeTrend", // log of (volume hours 24-48) / (volume hours 0-24)
  "activity", // share of hours 24-48 with at least one trade
  "holdersLog", // log10 holders at T0
  "holderGrowth", // log of holders at T0 / holders 24h earlier
  "graduated", // 1 if the token left its launchpad before T0
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];
export type Features = Record<FeatureKey, number | null>;

/** Merge hourly candles from several pools: for each hour keep the candle with the most volume. */
export function stitchCandles(series: Candle[][]): Candle[] {
  const byHour = new Map<number, Candle>();
  for (const list of series) {
    for (const c of list) {
      const hour = Math.floor(c.t / H) * H;
      const prev = byHour.get(hour);
      if (!prev || c.v > prev.v) byHour.set(hour, { ...c, t: hour });
    }
  }
  return [...byHour.values()].sort((a, b) => a.t - b.t);
}

/** Last close of a candle that fully closed at or before `t`. */
export function priceAt(candles: Candle[], t: number): number | null {
  let p: number | null = null;
  for (const c of candles) {
    if (c.t + H <= t) p = c.c;
    else break;
  }
  return p;
}

function holdersAt(points: HolderPoint[], t: number): number | null {
  let v: number | null = null;
  for (const p of points) {
    if (p.t <= t) v = p.holders;
    else break;
  }
  return v;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function computeFeatures(args: {
  candles: Candle[];
  holders: HolderPoint[];
  launchTs: number;
  supply: number | null;
  graduatedAt: number | null;
  snapshotHours?: number;
}): Features | null {
  const { candles, holders, launchTs, supply, graduatedAt } = args;
  const t0 = launchTs + (args.snapshotHours ?? SNAPSHOT_HOURS) * H;
  const tMid = t0 - 24 * H;
  const before = candles.filter((c) => c.t >= launchTs - H && c.t + H <= t0);
  if (before.length < 6) return null; // too little trading to say anything

  const p0 = priceAt(candles, t0);
  const pMid = priceAt(candles, tMid);
  if (!p0 || p0 <= 0) return null;

  const firstHalf = before.filter((c) => c.t < tMid);
  const secondHalf = before.filter((c) => c.t >= tMid);
  const peak = Math.max(...before.map((c) => c.c));

  const rets: number[] = [];
  for (let i = 1; i < secondHalf.length; i++) {
    const a = secondHalf[i - 1].c;
    const b = secondHalf[i].c;
    if (a > 0 && b > 0) rets.push(Math.log(b / a));
  }
  const mean = rets.length ? sum(rets) / rets.length : 0;
  const volatility = rets.length > 1 ? Math.sqrt(sum(rets.map((r) => (r - mean) ** 2)) / (rets.length - 1)) : null;

  const v1 = sum(firstHalf.map((c) => c.v));
  const v2 = sum(secondHalf.map((c) => c.v));
  const h0 = holdersAt(holders, t0);
  const hPrev = holdersAt(holders, tMid);

  return {
    mcapLog: supply ? Math.log10(p0 * supply) : null,
    ret24: pMid && pMid > 0 ? Math.log(p0 / pMid) : null,
    fromPeak: peak > 0 ? Math.log(p0 / peak) : null,
    volatility,
    volumeLog: Math.log10(v1 + v2 + 1),
    volumeTrend: Math.log((v2 + 1) / (v1 + 1)),
    activity: secondHalf.length / 24,
    holdersLog: h0 ? Math.log10(h0) : null,
    holderGrowth: h0 && hPrev ? Math.log(h0 / hPrev) : null,
    graduated: graduatedAt !== null && graduatedAt <= t0 ? 1 : 0,
  };
}

export type OutcomeResult = {
  outcome: Outcome;
  p0: number;
  maxMultiple: number; // best hourly close / p0
  minMultiple: number; // worst hourly close / p0
  endMultiple: number; // price at T0 + 7d / p0
};

/** Label what happened in the 7 days after T0. Returns null if the window is not complete yet. */
export function labelOutcome(candles: Candle[], launchTs: number, nowTs: number): OutcomeResult | null {
  const t0 = launchTs + SNAPSHOT_HOURS * H;
  const tEnd = t0 + WINDOW_HOURS * H;
  if (nowTs < tEnd) return null;
  const p0 = priceAt(candles, t0);
  if (!p0 || p0 <= 0) return null;

  const after = candles.filter((c) => c.t >= t0 && c.t + H <= tEnd);
  // No trades at all after T0 means the price never moved: the token simply went quiet.
  const closes = after.length ? after.map((c) => c.c) : [p0];
  const maxMultiple = Math.max(...closes) / p0;
  const minMultiple = Math.min(...closes) / p0;
  const endMultiple = (priceAt(candles, tEnd) ?? p0) / p0;

  let outcome: Outcome = "neither";
  if (maxMultiple >= RULES.rocketMultiple) outcome = "rocket";
  else if (minMultiple <= RULES.rugDrop && endMultiple <= RULES.rugStaysBelow) outcome = "rug";

  return { outcome, p0, maxMultiple, minMultiple, endMultiple };
}

/** Compact chart: hourly closes relative to the T0 price, from launch to T0 + 7d (carry-forward fills gaps). */
export function relativeSeries(candles: Candle[], launchTs: number, p0: number, hours: number): number[] {
  const closeByHour = new Map<number, number>();
  for (const c of candles) closeByHour.set(Math.floor((c.t - launchTs) / H), c.c);
  const first = candles.find((c) => c.t >= launchTs - H);
  let last = first ? first.o : p0;
  const out: number[] = [];
  for (let h = 0; h < hours; h++) {
    last = closeByHour.get(h) ?? last;
    out.push(Number((last / p0).toPrecision(4)));
  }
  return out;
}

/** Hourly USD volume aligned with relativeSeries. */
export function volumeSeries(candles: Candle[], launchTs: number, hours: number): number[] {
  const out = new Array<number>(hours).fill(0);
  for (const c of candles) {
    const h = Math.floor((c.t - launchTs) / H);
    if (h >= 0 && h < hours) out[h] += Math.round(c.v);
  }
  return out;
}
