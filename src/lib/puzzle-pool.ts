import type { DatasetToken } from "./dataset-types.ts";
import type { Outcome } from "./features.ts";
import type { PoolByOutcome } from "./puzzles.ts";

/** Puzzles only use tokens with every fact available, so players never see a blank card. */
export function isPuzzleEligible(t: DatasetToken): boolean {
  const f = t.features;
  return f.mcapLog !== null && f.holdersLog !== null && f.holderGrowth !== null;
}

/** The token ids each daily puzzle draws from. Shared by the app and the commitment script. */
export function buildPuzzlePool(tokens: DatasetToken[]): PoolByOutcome {
  const pool: PoolByOutcome = { rug: [], neither: [], rocket: [] };
  for (const t of tokens) if (isPuzzleEligible(t)) pool[t.outcome].push(t.id);
  for (const o of Object.keys(pool) as Outcome[]) pool[o].sort();
  return pool;
}
