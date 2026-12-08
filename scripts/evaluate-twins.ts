/**
 * Does Twins work? Leave-one-out check on the built dataset: for every token, hide it, find its
 * twins among the others, and compare the twins' outcome shares with what really happened.
 *
 *   node scripts/evaluate-twins.ts
 *
 * Reports coverage (tokens with enough twins), Brier score vs the plain base rate (lower is
 * better), and how strongly twins separate rugs and rockets from everything else.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Dataset } from "../src/lib/dataset-types.ts";
import type { Outcome } from "../src/lib/features.ts";
import { findTwins } from "../src/lib/twins.ts";

const d = JSON.parse(readFileSync(join("data", "dataset.json"), "utf8")) as Dataset;
const OUTCOMES: Outcome[] = ["rug", "rocket", "neither"];
let covered = 0;
let brierTwins = 0;
let brierBase = 0;
const share: Record<Outcome, { own: number[]; other: number[] }> = {
  rug: { own: [], other: [] },
  rocket: { own: [], other: [] },
  neither: { own: [], other: [] },
};

d.tokens.forEach((t, i) => {
  const r = findTwins(t.features, d.tokens, d.stats, d.radius, i);
  if (!r.enough) return;
  covered++;
  for (const o of OUTCOMES) {
    const y = t.outcome === o ? 1 : 0;
    brierTwins += (r.shares[o] - y) ** 2;
    brierBase += (r.baseRates[o] - y) ** 2;
    (t.outcome === o ? share[o].own : share[o].other).push(r.shares[o]);
  }
});

const pct = (xs: number[]) => `${Math.round((100 * xs.reduce((a, b) => a + b, 0)) / Math.max(xs.length, 1))}%`;
console.log(`Tokens: ${d.tokens.length}, with enough twins: ${covered} (${Math.round((100 * covered) / d.tokens.length)}%)`);
console.log(`Brier score: twins ${(brierTwins / covered).toFixed(3)} vs base rate ${(brierBase / covered).toFixed(3)} (lower is better)`);
console.log(`Rug share among twins:    actual rugs ${pct(share.rug.own)} vs other tokens ${pct(share.rug.other)}`);
console.log(`Rocket share among twins: actual rockets ${pct(share.rocket.own)} vs other tokens ${pct(share.rocket.other)}`);
