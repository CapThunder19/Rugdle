/**
 * Stage 1 of the data pipeline: download raw history for recent Solana launches.
 *
 *   node scripts/collect.ts --probe      # day-1 check: does megafilter return dead pools?
 *   node scripts/collect.ts              # full collection (resumable, cached on disk)
 *
 * Options: --max-per-day=200  --holders-min=150  --dex=<dex id, default: all dexes>
 *
 * Tokens that gain traction graduate from their launchpad and move to a new pool, so we search
 * every DEX, then use each token's EARLIEST pool as its real launch. Old tokens that merely got a
 * new pool are skipped because their earliest pool is outside the age window.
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
  tokenPools,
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
const MAX_PER_DAY = Number(args["max-per-day"] ?? 200);
const HOLDERS_MIN = Number(args["holders-min"] ?? 150);
const DEX = args.dex ?? "";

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
        dexes: DEX || undefined,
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

let outOfWindow = 0;

async function enrich(candidate: PoolSummary) {
  const token = candidate.tokenAddress;
  const file = join(TOKENS, token + ".json");
  const skipFile = join(TOKENS, token + ".skip");
  if (existsSync(file) || existsSync(skipFile)) return;

  // The earliest pool is the real launch (e.g. the pump.fun bonding curve before graduation).
  const pools = await tokenPools(get, token);
  const all = pools.length ? pools : [candidate];
  const launch = all.reduce((a, b) => (a.createdAt <= b.createdAt ? a : b));
  const ageH = (Date.now() / 1000 - launch.createdAt) / 3600;
  if (ageH < MIN_AGE_H || ageH > MAX_AGE_H) {
    outOfWindow++;
    writeFileSync(skipFile, `launch age ${Math.round(ageH)}h`);
    return;
  }

  const info = await tokenInfo(get, token);
  const holders = await holdersChart(get, token, "30");
  // Launch pool + where trading moved (graduation pool, else the most liquid pool).
  const poolAddrs = new Set([launch.poolAddress]);
  if (info.migratedPoolAddress) poolAddrs.add(info.migratedPoolAddress);
  else if (all[0]) poolAddrs.add(all[0].poolAddress);
  const series = [];
  for (const p of poolAddrs) series.push(await poolHourlyCandles(get, p));
  const pool = { ...launch, supply: all.find((p) => p.supply)?.supply ?? null };
  writeFileSync(file, JSON.stringify({ pool, info, holders, series, collectedAt: Math.floor(Date.now() / 1000) }));
}

async function main() {
  console.log(`Listing ${DEX || "all-dex"} launches aged ${MIN_AGE_H}-${MAX_AGE_H}h with >= ${HOLDERS_MIN} holders...`);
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
  console.log(
    `\nDone. ${done - failed} tokens processed (${outOfWindow} older tokens skipped), ${failed} failed, ${calls} API calls.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
