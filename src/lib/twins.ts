/**
 * Twins: find historical tokens whose 48h profile looks like a given token, and report
 * what actually happened to them. Plain nearest-neighbour search on standardised features.
 */
import { FEATURE_KEYS, type FeatureKey, type Features, type Outcome } from "./features.ts";

export const MIN_TWINS = 30;
const MAX_TWINS = 500;

export type FeatureStats = Record<FeatureKey, { mean: number; std: number }>;

export type TwinCandidate = { features: Features; outcome: Outcome };

const WEIGHTS: Record<FeatureKey, number> = {
  mcapLog: 1,
  ret24: 1,
  fromPeak: 1,
  volatility: 0.75,
  volumeLog: 1,
  volumeTrend: 1,
  activity: 0.75,
  holdersLog: 1,
  holderGrowth: 1,
  graduated: 0.5,
};

export function computeStats(rows: Features[]): FeatureStats {
  const out = {} as FeatureStats;
  for (const k of FEATURE_KEYS) {
    const xs = rows.map((r) => r[k]).filter((x): x is number => x !== null);
    const mean = xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);
    const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(xs.length - 1, 1);
    out[k] = { mean, std: Math.sqrt(variance) || 1 };
  }
  return out;
}

/** Standardise; a missing value sits at the mean so it neither helps nor hurts a match. */
export function vectorize(f: Features, stats: FeatureStats): number[] {
  return FEATURE_KEYS.map((k) => {
    const v = f[k];
    return v === null ? 0 : ((v - stats[k].mean) / stats[k].std) * WEIGHTS[k];
  });
}

function distance(a: number[], b: number[]) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
}

/**
 * Radius calibration: the median distance from a token to its k-th nearest neighbour.
 * Using a fixed radius (not a fixed k) means unusual tokens honestly get fewer twins.
 */
export function calibrateRadius(vectors: number[][], k = 50, sample = 400): number {
  const step = Math.max(1, Math.floor(vectors.length / sample));
  const kth: number[] = [];
  for (let i = 0; i < vectors.length; i += step) {
    const d = vectors.map((v, j) => (i === j ? Infinity : distance(vectors[i], v))).sort((a, b) => a - b);
    if (d.length > k) kth.push(d[k - 1]);
  }
  kth.sort((a, b) => a - b);
  return kth[Math.floor(kth.length / 2)] ?? 1;
}

export type TwinsResult = {
  n: number;
  enough: boolean;
  shares: Record<Outcome, number>; // 0..1 among twins
  baseRates: Record<Outcome, number>; // 0..1 across the whole dataset
  nearest: { index: number; distance: number }[];
};

export function findTwins(
  target: Features,
  candidates: TwinCandidate[],
  stats: FeatureStats,
  radius: number,
  excludeIndex = -1,
): TwinsResult {
  const v = vectorize(target, stats);
  const scored = candidates
    .map((c, index) => ({ index, distance: distance(v, vectorize(c.features, stats)) }))
    .filter((s) => s.index !== excludeIndex)
    .sort((a, b) => a.distance - b.distance);
  const within = scored.filter((s) => s.distance <= radius).slice(0, MAX_TWINS);

  const count = (list: { index: number }[]) => {
    const c: Record<Outcome, number> = { rocket: 0, rug: 0, neither: 0 };
    for (const s of list) c[candidates[s.index].outcome]++;
    const n = Math.max(list.length, 1);
    return { rocket: c.rocket / n, rug: c.rug / n, neither: c.neither / n };
  };

  return {
    n: within.length,
    enough: within.length >= MIN_TWINS,
    shares: count(within),
    baseRates: count(candidates.map((_, index) => ({ index }))),
    nearest: within.slice(0, 5),
  };
}
