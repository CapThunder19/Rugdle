/**
 * Stage 1 of the data pipeline: download raw history for recent Solana launches.
 *
 *   node scripts/collect.ts --probe      # day-1 check: does megafilter return dead pools?
 *   node scripts/collect.ts              # full collection (resumable, cached on disk)
 *
 * Options: --max-per-day=300  --holders-min=150  --dex=pump-fun
 *
 * Sampling is survivorship-free on purpose: we never filter on current volume or liquidity
 * (dead tokens have none). We filter on holder count, which does not drop when a token dies.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  createFetcher,
  holdersChart,
  megafilterPools,
  poolHourlyCandles,
  tokenInfo,
  type PoolSummary,
} from "../src/lib/coingecko.ts";
import { SNAPSHOT_HOURS, WINDOW_HOURS } from "../src/lib/features.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  }),
);
const PROBE = args.probe === "true";
const MAX_PER_DAY = Number(args["max-per-day"] ?? 300);
const HOLDERS_MIN = Number(args["holders-min"] ?? 150);
const DEX = args.dex ?? "pump-fun";

const RAW = join("data", "raw");
const CACHE = join(RAW, "cache");
const TOKENS = join(RAW, "tokens");
for (const d of [CACHE, TOKENS]) mkdirSync(d, { recursive: true });

const rawGet = createFetcher(process.env.COINGECKO_API_KEY ?? "", 400);
const today = new Date().toISOString().slice(0, 10);
let calls = 0;

/** Disk-cached GET. Cache keys include today's date so "hours ago" queries refresh daily. */
async function get(path: string): Promise<unknown> {
  const key = createHash("sha1").update(today + path).digest("hex");
  const file = join(CACHE, key + ".json");
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  calls++;
  const json = await rawGet(path);
  writeFileSync(file, JSON.stringify(json));
  return json;
}

// The game needs a full 48h + 7d history, and holders_chart (days=30) only has daily points
// for the last 30 days, so we sample launches that are 9 to 30 days old.
const MIN_AGE_H = SNAPSHOT_HOURS + WINDOW_HOURS; // 216
const MAX_AGE_H = 720;

async function listLaunches(): Promise<PoolSummary[]> {
  const seen = new Map<string, PoolSummary>();
  for (let start = MIN_AGE_H; start < MAX_AGE_H; start += 24) {
    const end = Math.min(start + 24, MAX_AGE_H);
    let inSlice = 0;
    for (let page = 1; inSlice < MAX_PER_DAY; page++) {
      const pools = await megafilterPools(get, {
        minHours: start,
        maxHours: end,
        page,
        dexes: DEX,
        holderCountMin: HOLDERS_MIN,
      });
      if (pools.length === 0) break;
      for (const p of pools) {
        const prev = seen.get(p.tokenAddress);
        if (!prev || p.createdAt < prev.createdAt) seen.set(p.tokenAddress, p);
      }
      inSlice += pools.length;
    }
    console.log(`  age ${start}-${end}h: ${inSlice} pools (total tokens ${seen.size})`);
    if (PROBE) break;
  }
  return [...seen.values()];
}

async function probe(pools: PoolSummary[]) {
  const reserves = pools.map((p) => p.reserveUsd ?? 0).sort((a, b) => a - b);
  const dead = reserves.filter((r) => r < 1000).length;
  console.log(`\nPROBE: ${pools.length} pools in the first 24h slice`);
  console.log(`  current liquidity < $1k (likely dead): ${dead}`);
  console.log(`  median current liquidity: $${Math.round(reserves[Math.floor(reserves.length / 2)] ?? 0)}`);
  const sample = pools[0];
  if (sample) {
    const info = await tokenInfo(get, sample.tokenAddress);
    const holders = await holdersChart(get, sample.tokenAddress, "30");
    const candles = await poolHourlyCandles(get, sample.poolAddress);
    console.log(`  sample token ${info.symbol}: ${candles.length} hourly candles, ${holders.length} holder points`);
    console.log(`  launchpad completed: ${info.launchpadCompleted}, migrated pool: ${info.migratedPoolAddress}`);
  }
  console.log(dead > 0 ? "\n✅ Dead pools are returned. Survivorship-free sampling works." : "\n⚠️  No dead pools seen. Check before continuing.");
}

async function enrich(pool: PoolSummary) {
  const file = join(TOKENS, pool.tokenAddress + ".json");
  if (existsSync(file)) return;
  const info = await tokenInfo(get, pool.tokenAddress);
  const holders = await holdersChart(get, pool.tokenAddress, "30");
  const series = [await poolHourlyCandles(get, pool.poolAddress)];
  if (info.migratedPoolAddress && info.migratedPoolAddress !== pool.poolAddress) {
    series.push(await poolHourlyCandles(get, info.migratedPoolAddress));
  }
  writeFileSync(file, JSON.stringify({ pool, info, holders, series, collectedAt: Math.floor(Date.now() / 1000) }));
}

async function main() {
  console.log(`Listing ${DEX} launches aged ${MIN_AGE_H}-${MAX_AGE_H}h with >= ${HOLDERS_MIN} holders...`);
  const pools = await listLaunches();
  if (PROBE) return probe(pools);

  let done = 0;
  let failed = 0;
  const queue = [...pools];
  const workers = Array.from({ length: 6 }, async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      try {
        await enrich(p);
      } catch (e) {
        failed++;
        console.warn(`  skip ${p.tokenAddress}: ${(e as Error).message.slice(0, 120)}`);
      }
      if (++done % 50 === 0) console.log(`  enriched ${done}/${pools.length} (API calls this run: ${calls})`);
    }
  });
  await Promise.all(workers);
  console.log(`\nDone. ${done - failed} tokens saved to ${TOKENS}, ${failed} failed, ${calls} API calls.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
