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
  // Keep precision near the extremes: -99.6% is not -100%.
  const text = Math.abs(p) >= 99 && Math.abs(p) < 100 ? p.toFixed(1) : String(Math.round(p));
  return `${p >= 0 ? "+" : ""}${text}%`;
};
const usd = (log10: number) => {
  const v = 10 ** log10;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${Math.round(v / 1e3)}k`;
  return `$${Math.round(v)}`;
};
const count = (log10: number) => Math.round(10 ** log10).toLocaleString("en-US");

/** Label + value formatter for each signal. Log features are averaged in log space (typical = geometric mean). */
const SIGNAL: Record<FeatureKey, { label: string; fmt: (v: number) => string }> = {
  mcapLog: { label: "Market cap at 48h", fmt: usd },
  ret24: { label: "Price move, hour 24 to 48", fmt: pct },
  fromPeak: { label: "Price at 48h vs its early peak", fmt: pct },
  volatility: { label: "Typical hourly swing", fmt: (v) => `${Math.round(v * 100)}%` },
  volumeLog: { label: "48h trading volume", fmt: usd },
  volumeTrend: { label: "Day-2 volume vs day 1", fmt: pct },
  activity: { label: "Hours with trades on day 2", fmt: (v) => `${Math.round(v * 24)} of 24` },
  holdersLog: { label: "Holders at 48h", fmt: count },
  holderGrowth: { label: "Holder growth on day 2", fmt: pct },
  graduated: { label: "Graduated from its launchpad by 48h", fmt: (v) => `${Math.round(v * 100)}%` },
};

const LABEL: Record<Outcome, string> = { rocket: "rockets", rug: "rugs", neither: "the rest" };

/**
 * Returns e.g. "Holders at 48h: 93. Typical rockets had 300, rugs 120, the rest 150."
 * The signal is the one where this token leans most clearly toward its real outcome.
 */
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
  const { label, fmt } = SIGNAL[best.k];
  const v = f[best.k] as number;
  if (best.k === "graduated") {
    const share = (o: Outcome) => fmt(means[o].graduated ?? 0);
    return `It ${v ? "had" : "had not"} graduated from its launchpad by 48h. Share that had: rockets ${share("rocket")}, rugs ${share("rug")}, the rest ${share("neither")}.`;
  }
  const order: Outcome[] = [outcome, ...(["rocket", "rug", "neither"] as Outcome[]).filter((o) => o !== outcome)];
  const typical = order
    .filter((o) => means[o][best.k] !== undefined)
    .map((o, i) => `${i === 0 ? `typical for ${LABEL[o]}` : LABEL[o]} ${fmt(means[o][best.k] as number)}`)
    .join(", ");
  return `${label}: ${fmt(v)}. For comparison, ${typical}.`;
}
