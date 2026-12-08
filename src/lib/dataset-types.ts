import type { HolderPoint } from "./coingecko.ts";
import type { Features, Outcome } from "./features.ts";
import type { FeatureStats } from "./twins.ts";

export type DatasetToken = {
  id: string;
  address: string;
  name: string;
  symbol: string;
  image: string | null;
  launchTs: number;
  mintAuthorityLive: boolean;
  freezeAuthorityLive: boolean;
  features: Features;
  outcome: Outcome;
  maxMultiple: number;
  minMultiple: number;
  endMultiple: number;
  p0: number;
  /** Hourly close / T0 price, from launch to T0 + 7 days (216 points). */
  series: number[];
  /** Hourly USD volume aligned with `series`. */
  volume: number[];
  holders: HolderPoint[];
};

export type Dataset = {
  generatedAt: string;
  rules: {
    rocketMultiple: number;
    rugDrop: number;
    rugStaysBelow: number;
    snapshotHours: number;
    windowHours: number;
    minVolume48hUsd: number;
  };
  stats: FeatureStats;
  radius: number;
  counts: Record<Outcome, number>;
  tokens: DatasetToken[];
};
