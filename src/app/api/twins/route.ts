import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import {
  CoinGeckoError,
  createFetcher,
  holdersChart,
  poolHourlyCandles,
  tokenInfo,
  tokenPools,
} from "@/lib/coingecko.ts";
import { SNAPSHOT_HOURS, computeFeatures, labelOutcome, relativeSeries, stitchCandles } from "@/lib/features.ts";
import { findTwins, MIN_TWINS } from "@/lib/twins.ts";
import { DataUnavailableError, loadData } from "@/lib/server-data.ts";

export const dynamic = "force-dynamic";

const H = 3600;
const MAX_AGE_H = 40 * 24; // 1000 hourly candles back from now
const cache = new Map<string, { at: number; body: unknown }>();
let fetcher: ReturnType<typeof createFetcher> | null = null;

/** GET /api/twins?address=<mint> : historical twins of a token at its 48h mark. */
export async function GET(req: Request) {
  const address = new URL(req.url).searchParams.get("address")?.trim() ?? "";
  try {
    new PublicKey(address);
  } catch {
    return NextResponse.json({ error: "That doesn't look like a Solana token address." }, { status: 400 });
  }
  const hit = cache.get(address);
  if (hit && Date.now() - hit.at < 10 * 60_000) return NextResponse.json(hit.body);

  if (!process.env.COINGECKO_API_KEY) {
    return NextResponse.json({ error: "Twins needs a CoinGecko API key on the server (COINGECKO_API_KEY)." }, { status: 503 });
  }
  try {
    const { dataset } = loadData();
    fetcher ??= createFetcher(process.env.COINGECKO_API_KEY ?? "", 300);
    const get = fetcher;

    const pools = await tokenPools(get, address);
    if (!pools.length) return NextResponse.json({ error: "CoinGecko has no pools for this token." }, { status: 404 });
    const launch = pools.reduce((a, b) => (a.createdAt <= b.createdAt ? a : b));
    const now = Math.floor(Date.now() / 1000);
    const ageHours = Math.floor((now - launch.createdAt) / H);

    const [info, holders] = await Promise.all([tokenInfo(get, address), holdersChart(get, address, "30")]);
    const base = {
      token: { address, name: info.name, symbol: info.symbol, image: info.imageUrl },
      ageHours,
      today: {
        holders: info.holders,
        topTenPct: info.topTenPct,
        developerHoldingPct: info.developerHoldingPct,
        gtScore: info.gtScore,
        mintAuthorityLive: info.mintAuthority !== null && info.mintAuthority.toLowerCase() !== "no",
        freezeAuthorityLive: info.freezeAuthority !== null && info.freezeAuthority.toLowerCase() !== "no",
      },
    };

    if (ageHours < SNAPSHOT_HOURS) {
      const body = { ...base, status: "too-young", hoursLeft: SNAPSHOT_HOURS - ageHours };
      cache.set(address, { at: Date.now(), body });
      return NextResponse.json(body);
    }
    if (ageHours > MAX_AGE_H) {
      return NextResponse.json({ ...base, status: "too-old" });
    }

    const poolAddrs = new Set([launch.poolAddress]);
    if (info.migratedPoolAddress) poolAddrs.add(info.migratedPoolAddress);
    else if (pools[0]) poolAddrs.add(pools[0].poolAddress); // most liquid pool
    const series = await Promise.all([...poolAddrs].map((p) => poolHourlyCandles(get, p)));
    const candles = stitchCandles(series);
    const supply = pools.find((p) => p.supply)?.supply ?? null;

    const features = computeFeatures({
      candles,
      holders,
      launchTs: launch.createdAt,
      supply,
      graduatedAt: info.launchpadCompletedAt,
    });
    if (!features) {
      return NextResponse.json({ ...base, status: "no-trading" });
    }

    const twins = findTwins(features, dataset.tokens, dataset.stats, dataset.radius);
    const actual = labelOutcome(candles, launch.createdAt, now);
    const p0 = candles.length ? (actual?.p0 ?? null) : null;

    const body = {
      ...base,
      status: "ok",
      minTwins: MIN_TWINS,
      datasetSize: dataset.tokens.length,
      twins: {
        n: twins.n,
        enough: twins.enough,
        shares: twins.shares,
        baseRates: twins.baseRates,
        nearest: twins.nearest.map(({ index }) => {
          const t = dataset.tokens[index];
          return {
            name: t.name,
            symbol: t.symbol,
            address: t.address,
            outcome: t.outcome,
            maxMultiple: t.maxMultiple,
            endMultiple: t.endMultiple,
            series: t.series,
          };
        }),
      },
      features,
      // If the 7-day window has already passed we can also show what this token really did.
      actual: actual ? { ...actual, series: p0 ? relativeSeries(candles, launch.createdAt, p0, 216) : null } : null,
    };
    cache.set(address, { at: Date.now(), body });
    return NextResponse.json(body);
  } catch (e) {
    if (e instanceof DataUnavailableError) return NextResponse.json({ error: e.message }, { status: 503 });
    if (e instanceof CoinGeckoError && e.status === 404) {
      return NextResponse.json({ error: "CoinGecko doesn't track this token on Solana." }, { status: 404 });
    }
    console.error(`twins ${address}: ${(e as Error).message}`);
    return NextResponse.json({ error: "Could not load data for this token right now." }, { status: 502 });
  }
}
