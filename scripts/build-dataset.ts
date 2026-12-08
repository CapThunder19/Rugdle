/**
 * Stage 2 of the data pipeline: turn raw downloads into the dataset the app serves.
 *
 *   node scripts/build-dataset.ts
 *
 * Reads data/raw/tokens/*.json and writes data/dataset.json: per token, the features at the
 * 48h mark, the 7-day outcome, and a compact relative price + volume series for the charts.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import type { Candle, HolderPoint, PoolSummary, TokenInfo } from "../src/lib/coingecko.ts";
import {
  RULES,
  SNAPSHOT_HOURS,
  WINDOW_HOURS,
  computeFeatures,
  labelOutcome,
  relativeSeries,
  stitchCandles,
  volumeSeries,
  type Features,
} from "../src/lib/features.ts";
import { calibrateRadius, computeStats, vectorize } from "../src/lib/twins.ts";
import type { Dataset, DatasetToken } from "../src/lib/dataset-types.ts";

const MIN_VOLUME_48H_USD = 10_000; // ignore launches nobody actually traded
const TOKENS = join("data", "raw", "tokens");
const HOURS = SNAPSHOT_HOURS + WINDOW_HOURS;

type Raw = { pool: PoolSummary; info: TokenInfo; holders: HolderPoint[]; series: Candle[][]; collectedAt: number };

const files = readdirSync(TOKENS).filter((f) => f.endsWith(".json"));
const tokens: DatasetToken[] = [];
const skipped: Record<string, number> = {};
const skip = (why: string) => (skipped[why] = (skipped[why] ?? 0) + 1);

for (const f of files) {
  const raw = JSON.parse(readFileSync(join(TOKENS, f), "utf8")) as Raw;
  const candles = stitchCandles(raw.series);
  const launchTs = raw.pool.createdAt;
  const features = computeFeatures({
    candles,
    holders: raw.holders,
    launchTs,
    supply: raw.pool.supply,
    graduatedAt: raw.info.launchpadCompletedAt,
  });
  if (!features) { skip("too little trading before 48h"); continue; }
  if ((features.volumeLog ?? 0) < Math.log10(MIN_VOLUME_48H_USD)) { skip("48h volume below minimum"); continue; }
  const result = labelOutcome(candles, launchTs, raw.collectedAt);
  if (!result) { skip("7-day window incomplete"); continue; }

  tokens.push({
    id: createHash("sha1").update(raw.info.address).digest("hex").slice(0, 10),
    address: raw.info.address,
    name: raw.info.name,
    symbol: raw.info.symbol,
    image: raw.info.imageUrl,
    launchTs,
    mintAuthorityLive: raw.info.mintAuthority !== null && raw.info.mintAuthority.toLowerCase() !== "no",
    freezeAuthorityLive: raw.info.freezeAuthority !== null && raw.info.freezeAuthority.toLowerCase() !== "no",
    features: roundFeatures(features),
    outcome: result.outcome,
    maxMultiple: round(result.maxMultiple),
    minMultiple: round(result.minMultiple),
    endMultiple: round(result.endMultiple),
    p0: result.p0,
    series: relativeSeries(candles, launchTs, result.p0, HOURS),
    volume: volumeSeries(candles, launchTs, HOURS),
    holders: raw.holders.filter((h) => h.t >= launchTs - 86400 && h.t <= launchTs + HOURS * 3600),
  });
}

const stats = computeStats(tokens.map((t) => t.features));
const radius = calibrateRadius(tokens.map((t) => vectorize(t.features, stats)), 100);
const counts = { rocket: 0, rug: 0, neither: 0 };
for (const t of tokens) counts[t.outcome]++;

const dataset: Dataset = {
  generatedAt: new Date().toISOString(),
  rules: { ...RULES, snapshotHours: SNAPSHOT_HOURS, windowHours: WINDOW_HOURS, minVolume48hUsd: MIN_VOLUME_48H_USD },
  stats,
  radius: round(radius),
  counts,
  tokens,
};
writeFileSync(join("data", "dataset.json"), JSON.stringify(dataset));

console.log(`Dataset: ${tokens.length} tokens from ${files.length} downloads`);
console.log(`Outcomes: ${counts.rocket} rocket, ${counts.rug} rug, ${counts.neither} neither`);
console.log(`Twins radius: ${round(radius)}`);
console.log("Skipped:", skipped);

function round(x: number) {
  return Number(x.toPrecision(5));
}
function roundFeatures(f: Features): Features {
  const out = { ...f };
  for (const k of Object.keys(out) as (keyof Features)[]) {
    const v = out[k];
    if (v !== null) out[k] = round(v);
  }
  return out;
}
