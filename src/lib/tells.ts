/**
 * "The tell": after the reveal, point at the one 48h signal that best fits what actually happened.
 * Purely statistical: compares the token's features with the average profile of each outcome
 * in the dataset, and picks the feature that separates its real outcome the most.
 */
import { FEATURE_KEYS, type FeatureKey, type Features, type Outcome } from "./features.ts";
import type { FeatureStats } from "./twins.ts";

export type ClassMeans = Record<Outcome, Partial<Record<FeatureKey, number>>>;

export function computeClassMeans(rows: { features: Features; outcome: Outcome }[]): ClassMeans {
  const out: ClassMeans = { rocket: {}, rug: {}, neither: {} };
  for (const o of ["rocket", "rug", "neither"] as Outcome[]) {
    const group = rows.filter((r) => r.outcome === o);
    for (const k of FEATURE_KEYS) {
      const xs = group.map((r) => r.features[k]).filter((x): x is number => x !== null);
      if (xs.length) out[o][k] = xs.reduce((a, b) => a + b, 0) / xs.length;
    }
  }
  return out;
}

const pct = (logRatio: number) => {
  const p = (Math.exp(logRatio) - 1) * 100;
  return `${p >= 0 ? "+" : ""}${Math.round(p)}%`;
};
const usd = (log10: number) => {
  const v = 10 ** log10;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${Math.round(v / 1e3)}k`;
  return `$${Math.round(v)}`;
};

const DESCRIBE: Record<FeatureKey, (v: number) => string> = {
  mcapLog: (v) => `market cap at 48h was ${usd(v)}`,
  ret24: (v) => `price moved ${pct(v)} between hour 24 and hour 48`,
  fromPeak: (v) => `price at 48h was ${pct(v)} from its early peak`,
  volatility: (v) => `hourly swings averaged ${Math.round(v * 100)}%`,
  volumeLog: (v) => `48h trading volume was ${usd(v)}`,
  volumeTrend: (v) => `volume on day 2 was ${pct(v)} vs day 1`,
  activity: (v) => `it traded in ${Math.round(v * 24)} of the 24 hours before the snapshot`,
  holdersLog: (v) => `it had ${Math.round(10 ** v).toLocaleString("en-US")} holders at 48h`,
  holderGrowth: (v) => `holders grew ${pct(v)} on day 2`,
  graduated: (v) => (v ? "it had already graduated from its launchpad" : "it had not graduated from its launchpad yet"),
};

const DESCRIBE_MEAN: Partial<Record<FeatureKey, (v: number) => string>> = {
  ret24: pct,
  fromPeak: pct,
  volumeTrend: pct,
  holderGrowth: pct,
  mcapLog: usd,
  volumeLog: usd,
  holdersLog: (v) => Math.round(10 ** v).toLocaleString("en-US"),
  volatility: (v) => `${Math.round(v * 100)}%`,
  activity: (v) => `${Math.round(v * 24)}h`,
};

const LABEL: Record<Outcome, string> = { rocket: "rockets", rug: "rugs", neither: "tokens that went nowhere" };

export function findTell(f: Features, outcome: Outcome, stats: FeatureStats, means: ClassMeans): string | null {
  let best: { k: FeatureKey; score: number } | null = null;
  for (const k of FEATURE_KEYS) {
    const v = f[k];
    const own = means[outcome][k];
    if (v === null || own === undefined) continue;
    const others = (["rocket", "rug", "neither"] as Outcome[])
      .filter((o) => o !== outcome)
      .map((o) => means[o][k])
      .filter((x): x is number => x !== undefined);
    if (!others.length) continue;
    const otherMean = others.reduce((a, b) => a + b, 0) / others.length;
    const separation = (own - otherMean) / stats[k].std; // how this outcome differs on average
    const agreement = (v - otherMean) / stats[k].std; // whether this token leans the same way
    if (Math.sign(separation) !== Math.sign(agreement) || Math.abs(separation) < 0.15) continue;
    if (Math.abs(agreement) < 0.3) continue; // the token must actually stand out on this signal
    // Yes/no signals are blunt; prefer a measured one when there is one.
    const weight = k === "graduated" ? 0.35 : 1;
    const score = weight * Math.abs(separation) * Math.min(Math.abs(agreement), 3);
    if (!best || score > best.score) best = { k, score };
  }
  if (!best) return null;
  const v = f[best.k] as number;
  const meanText = DESCRIBE_MEAN[best.k]?.(means[outcome][best.k] as number);
  const text = DESCRIBE[best.k](v);
  // Don't print "+0% (typical: +0%)": only show the comparison when it adds something.
  const typical = meanText && !text.includes(meanText) ? ` (typical for ${LABEL[outcome]}: ${meanText})` : "";
  return text.charAt(0).toUpperCase() + text.slice(1) + typical + ".";
}
