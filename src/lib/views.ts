/** Shapes sent to the browser. The puzzle view must never contain anything that reveals the answer. */
import type { DatasetToken } from "./dataset-types.ts";
import type { Outcome } from "./features.ts";
import type { HolderPoint } from "./coingecko.ts";

export const SLOTS = ["A", "B", "C", "D", "E"];
const SNAPSHOT = 48;

export type PuzzleToken = {
  slot: string;
  series: number[]; // relative to T0 price, hours 0..47
  volume: number[];
  holders: HolderPoint[]; // only points at or before T0
  facts: {
    marketCapUsd: number | null;
    volume48hUsd: number;
    holders: number | null;
    holderGrowthPct: number | null;
    graduated: boolean;
    mintAuthorityLive: boolean;
    freezeAuthorityLive: boolean;
  };
};

export type RevealToken = PuzzleToken & {
  outcome: Outcome;
  name: string;
  symbol: string;
  address: string;
  image: string | null;
  fullSeries: number[];
  fullVolume: number[];
  maxMultiple: number;
  minMultiple: number;
  endMultiple: number;
  tell: string | null;
};

export function toPuzzleToken(t: DatasetToken, i: number): PuzzleToken {
  const t0 = t.launchTs + SNAPSHOT * 3600;
  const f = t.features;
  return {
    slot: SLOTS[i],
    series: t.series.slice(0, SNAPSHOT),
    volume: t.volume.slice(0, SNAPSHOT),
    holders: t.holders.filter((h) => h.t <= t0).map((h) => ({ t: h.t - t.launchTs, holders: h.holders })),
    facts: {
      marketCapUsd: f.mcapLog === null ? null : Math.round(10 ** f.mcapLog),
      volume48hUsd: Math.round(t.volume.slice(0, SNAPSHOT).reduce((a, b) => a + b, 0)),
      holders: f.holdersLog === null ? null : Math.round(10 ** f.holdersLog),
      holderGrowthPct: f.holderGrowth === null ? null : Math.round((Math.exp(f.holderGrowth) - 1) * 100),
      graduated: f.graduated === 1,
      mintAuthorityLive: t.mintAuthorityLive,
      freezeAuthorityLive: t.freezeAuthorityLive,
    },
  };
}

export function toRevealToken(t: DatasetToken, i: number, tell: string | null): RevealToken {
  return {
    ...toPuzzleToken(t, i),
    outcome: t.outcome,
    name: t.name,
    symbol: t.symbol,
    address: t.address,
    image: t.image,
    fullSeries: t.series,
    fullVolume: t.volume,
    maxMultiple: t.maxMultiple,
    minMultiple: t.minMultiple,
    endMultiple: t.endMultiple,
    tell,
  };
}
