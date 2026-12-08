/**
 * Minimal CoinGecko Pro API client for the onchain (GeckoTerminal) endpoints Rugdle uses.
 * Works in Node scripts and in Next.js route handlers. Never import from client components:
 * the API key must stay on the server.
 */

const BASE = "https://pro-api.coingecko.com/api/v3";
export const NETWORK = "solana";

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };

export type PoolSummary = {
  poolAddress: string;
  tokenAddress: string;
  name: string;
  dex: string;
  createdAt: number; // unix seconds
  supply: number | null; // fdv / price, used to turn price into market cap
  reserveUsd: number | null;
};

export type TokenInfo = {
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  gtScore: number | null;
  holders: number | null;
  topTenPct: number | null;
  developerHoldingPct: number | null;
  launchpadCompleted: boolean;
  launchpadCompletedAt: number | null;
  migratedPoolAddress: string | null;
  categories: string[];
};

export type HolderPoint = { t: number; holders: number };

export class CoinGeckoError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Fetcher = (path: string) => Promise<unknown>;

/** Creates a fetcher with simple client-side pacing and retry on 429/5xx. */
export function createFetcher(apiKey: string, requestsPerMinute = 400): Fetcher {
  if (!apiKey) throw new Error("COINGECKO_API_KEY is missing");
  const gapMs = Math.ceil(60_000 / requestsPerMinute);
  let nextSlot = 0;

  async function waitTurn() {
    const now = Date.now();
    const slot = Math.max(now, nextSlot);
    nextSlot = slot + gapMs;
    if (slot > now) await new Promise((r) => setTimeout(r, slot - now));
  }

  return async function get(path: string) {
    for (let attempt = 0; attempt < 5; attempt++) {
      await waitTurn();
      const res = await fetch(BASE + path, {
        headers: { accept: "application/json", "x-cg-pro-api-key": apiKey },
      });
      if (res.ok) return res.json();
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
        continue;
      }
      const body = await res.text();
      throw new CoinGeckoError(res.status, `${res.status} on ${path}: ${body.slice(0, 300)}`);
    }
    throw new CoinGeckoError(429, `Gave up after retries on ${path}`);
  };
}

const num = (x: unknown): number | null => {
  if (x === null || x === undefined || x === "") return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
};
const toUnix = (iso: unknown): number | null => {
  if (typeof iso !== "string") return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
};
const stripNetwork = (id: string) => id.replace(/^[a-z0-9-]+_/, "");

// ---------- Endpoints ----------

type JsonApiPool = {
  attributes: {
    address: string;
    name: string;
    pool_created_at: string;
    fdv_usd?: string | null;
    base_token_price_usd?: string | null;
    reserve_in_usd?: string | null;
  };
  relationships: {
    base_token: { data: { id: string } };
    dex: { data: { id: string } };
  };
};

/** Megafilter page: pools created between `minHours` and `maxHours` ago. */
export async function megafilterPools(
  get: Fetcher,
  opts: { minHours: number; maxHours: number; page: number; dexes?: string; holderCountMin?: number },
): Promise<PoolSummary[]> {
  const q = new URLSearchParams({
    networks: NETWORK,
    pool_created_hour_min: String(opts.minHours),
    pool_created_hour_max: String(opts.maxHours),
    sort: "pool_created_at_desc",
    page: String(opts.page),
    include_unknown_honeypot_tokens: "true",
  });
  if (opts.dexes) q.set("dexes", opts.dexes);
  if (opts.holderCountMin) q.set("holder_count_min", String(opts.holderCountMin));
  const json = (await get(`/onchain/pools/megafilter?${q}`)) as { data?: JsonApiPool[] };
  return (json.data ?? []).map(parsePool);
}

/** All pools of a token (used to stitch a pre- and post-graduation price history). */
export async function tokenPools(get: Fetcher, token: string): Promise<PoolSummary[]> {
  const json = (await get(
    `/onchain/networks/${NETWORK}/tokens/${token}/pools?sort=h24_volume_usd_liquidity_desc`,
  )) as { data?: JsonApiPool[] };
  return (json.data ?? []).map(parsePool);
}

function parsePool(p: JsonApiPool): PoolSummary {
  const fdv = num(p.attributes.fdv_usd);
  const price = num(p.attributes.base_token_price_usd);
  return {
    poolAddress: p.attributes.address,
    tokenAddress: stripNetwork(p.relationships.base_token.data.id),
    name: p.attributes.name,
    dex: p.relationships.dex.data.id,
    createdAt: toUnix(p.attributes.pool_created_at) ?? 0,
    supply: fdv && price ? fdv / price : null,
    reserveUsd: num(p.attributes.reserve_in_usd),
  };
}

/** Hourly USD candles of the base token in a pool, oldest first. */
export async function poolHourlyCandles(
  get: Fetcher,
  pool: string,
  opts: { beforeTimestamp?: number; limit?: number } = {},
): Promise<Candle[]> {
  const q = new URLSearchParams({
    aggregate: "1",
    limit: String(opts.limit ?? 1000),
    currency: "usd",
    token: "base",
  });
  if (opts.beforeTimestamp) q.set("before_timestamp", String(opts.beforeTimestamp));
  const json = (await get(`/onchain/networks/${NETWORK}/pools/${pool}/ohlcv/hour?${q}`)) as {
    data?: { attributes?: { ohlcv_list?: number[][] } };
  };
  const list = json.data?.attributes?.ohlcv_list ?? [];
  return list
    .map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }))
    .sort((a, b) => a.t - b.t);
}

export async function tokenInfo(get: Fetcher, token: string): Promise<TokenInfo> {
  const json = (await get(`/onchain/networks/${NETWORK}/tokens/${token}/info`)) as {
    data: { attributes: Record<string, unknown> };
  };
  const a = json.data.attributes;
  const holders = (a.holders ?? {}) as { count?: unknown; distribution_percentage?: Record<string, unknown> };
  const lp = (a.launchpad_details ?? {}) as Record<string, unknown>;
  const auth = (x: unknown) => (typeof x === "string" && x !== "" ? x : null);
  return {
    address: String(a.address),
    name: String(a.name ?? ""),
    symbol: String(a.symbol ?? ""),
    imageUrl: (a.image_url as string) ?? null,
    mintAuthority: auth(a.mint_authority),
    freezeAuthority: auth(a.freeze_authority),
    gtScore: num(a.gt_score),
    holders: num(holders.count),
    topTenPct: num(holders.distribution_percentage?.top_10),
    developerHoldingPct: num(a.developer_holding_percentage),
    launchpadCompleted: lp.completed === true,
    launchpadCompletedAt: toUnix(lp.completed_at),
    migratedPoolAddress: auth(lp.migrated_destination_pool_address),
    categories: Array.isArray(a.categories) ? (a.categories as string[]) : [],
  };
}

/** Holder count history. `days=30` returns daily points. */
export async function holdersChart(get: Fetcher, token: string, days: "7" | "30" | "max" = "30"): Promise<HolderPoint[]> {
  const json = (await get(`/onchain/networks/${NETWORK}/tokens/${token}/holders_chart?days=${days}`)) as {
    data?: { attributes?: Record<string, unknown> };
  };
  // The list key is not pinned down in the docs; accept any array of [timestamp, count] pairs.
  const attrs = json.data?.attributes ?? {};
  const list = (Object.values(attrs).find((v) => Array.isArray(v)) ?? []) as unknown[][];
  return list
    .map(([t, n]) => ({ t: typeof t === "number" ? t : (toUnix(t) ?? 0), holders: num(n) ?? 0 }))
    .filter((p) => p.t > 0)
    .sort((a, b) => a.t - b.t);
}

export function isMintAuthorityLive(v: string | null) {
  return v !== null && v.toLowerCase() !== "no";
}
