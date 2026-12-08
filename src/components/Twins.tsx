"use client";

import { useState } from "react";
import type { Outcome } from "@/lib/features";
import { Chart } from "./Chart";
import { compact, multiple } from "@/lib/format";

type Shares = Record<Outcome, number>;
type Result = {
  status: "ok" | "too-young" | "too-old" | "no-trading";
  token: { address: string; name: string; symbol: string; image: string | null };
  ageHours: number;
  hoursLeft?: number;
  today: {
    holders: number | null;
    topTenPct: number | null;
    developerHoldingPct: number | null;
    gtScore: number | null;
    mintAuthorityLive: boolean;
    freezeAuthorityLive: boolean;
  };
  minTwins?: number;
  datasetSize?: number;
  twins?: {
    n: number;
    enough: boolean;
    shares: Shares;
    baseRates: Shares;
    nearest: { name: string; symbol: string; address: string; outcome: Outcome; maxMultiple: number; endMultiple: number; series: number[] }[];
  };
  actual?: { outcome: Outcome; maxMultiple: number; endMultiple: number; series: number[] | null } | null;
};

const LABEL: Record<Outcome, string> = { rug: "🪦 Rugged", neither: "😐 Neither", rocket: "🚀 Rocketed" };
const ORDER: Outcome[] = ["rug", "neither", "rocket"];
const pct = (x: number) => `${Math.round(x * 100)}%`;

export function Twins() {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await fetch(`/api/twins?address=${encodeURIComponent(address.trim())}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setResult(j as Result);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="game">
      <form className="card twins-form" onSubmit={check}>
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Paste a Solana token address"
          spellCheck={false}
          aria-label="Solana token address"
        />
        <button className="btn primary" disabled={loading || address.trim().length < 32}>
          {loading ? "Checking…" : "Find twins"}
        </button>
      </form>
      {error && <div className="panel error">{error}</div>}
      {result && <TwinsResult r={result} />}
    </div>
  );
}

function TwinsResult({ r }: { r: Result }) {
  const head = (
    <header className="card-head">
      <h2>
        {r.token.image && (
          // External token logo from CoinGecko.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.token.image} alt="" className="token-img" />
        )}
        {r.token.name} <span className="muted">${r.token.symbol}</span>
      </h2>
      <span className="muted">Launched {r.ageHours < 48 ? `${r.ageHours} hours` : `${Math.floor(r.ageHours / 24)} days`} ago</span>
    </header>
  );

  if (r.status !== "ok" || !r.twins) {
    const msg =
      r.status === "too-young"
        ? `Twins compare tokens at their 48-hour mark. Come back in ${r.hoursLeft} hours.`
        : r.status === "too-old"
          ? "This token is older than 40 days, so its first 48 hours are outside the history we compare."
          : "This token barely traded in its first 48 hours, so there's nothing to compare.";
    return (
      <section className="card">
        {head}
        <p>{msg}</p>
        <TodayFacts r={r} />
      </section>
    );
  }

  const t = r.twins;
  const top = ORDER.reduce((a, b) => (t.shares[a] >= t.shares[b] ? a : b));
  return (
    <>
      <section className="card">
        {head}
        {t.enough ? (
          <p className="twins-headline">
            Of <b>{t.n}</b> past tokens that looked like this one at 48 hours, <b className={top}>{pct(t.shares[top])}</b>{" "}
            {top === "rug" ? "fell 90% or more within 7 days" : top === "rocket" ? "went on to 2x within 7 days" : "did neither"}.
          </p>
        ) : (
          <p className="twins-headline">
            Not enough history: only <b>{t.n}</b> past tokens looked like this one (we need at least {r.minTwins}).
            This token is unusual, so we won&apos;t guess.
          </p>
        )}
        <div className="bars">
          {ORDER.map((o) => (
            <div key={o} className="bar-row">
              <span className="bar-label">{LABEL[o]}</span>
              <div className="bar-track">
                <div className={`bar-fill ${o}`} style={{ width: pct(t.enough ? t.shares[o] : 0) }} />
                <div className="bar-base" style={{ left: pct(t.baseRates[o]) }} title="All launches" />
              </div>
              <span className="bar-value">{t.enough ? pct(t.shares[o]) : "–"}</span>
            </div>
          ))}
          <p className="muted small">
            Tick mark = rate across all {compact(r.datasetSize ?? null)} launches in the dataset. Same rules as the game.
          </p>
        </div>
        <TodayFacts r={r} />
      </section>

      {r.actual?.series && (
        <section className={`card reveal ${r.actual.outcome}`}>
          <header className="card-head">
            <h2>What this token actually did</h2>
            <span className="muted">
              Its 7-day window after the 48h mark is already over: {LABEL[r.actual.outcome]}, best {multiple(r.actual.maxMultiple)}.
            </span>
          </header>
          <Chart series={r.actual.series} volume={[]} totalHours={r.actual.series.length} outcome={r.actual.outcome} />
        </section>
      )}

      {t.nearest.length > 0 && (
        <section className="card">
          <header className="card-head">
            <h2>Closest twins</h2>
            <span className="muted">The past launches whose first 48 hours looked the most like this one.</span>
          </header>
          <div className="twins-list">
            {t.nearest.map((n) => (
              <a key={n.address} className={`twin ${n.outcome}`} href={`https://www.geckoterminal.com/solana/tokens/${n.address}`} target="_blank" rel="noreferrer">
                <Chart series={n.series} volume={[]} totalHours={n.series.length} outcome={n.outcome} />
                <span className="twin-name">${n.symbol}</span>
                <span className="muted small">{LABEL[n.outcome]} · best {multiple(n.maxMultiple)}</span>
              </a>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function TodayFacts({ r }: { r: Result }) {
  const d = r.today;
  const items: [string, string][] = [
    ["Holders now", compact(d.holders)],
    ["Top 10 hold", d.topTenPct === null ? "–" : `${Math.round(d.topTenPct)}%`],
    ["Dev holds", d.developerHoldingPct === null ? "–" : `${d.developerHoldingPct.toFixed(1)}%`],
    ["GT Score", d.gtScore === null ? "–" : String(Math.round(d.gtScore))],
    ["Mint authority", d.mintAuthorityLive ? "Live ⚠️" : "Revoked"],
    ["Freeze authority", d.freezeAuthorityLive ? "Live ⚠️" : "Revoked"],
  ];
  return (
    <>
      <h3 className="facts-title">Right now</h3>
      <dl className="facts">
        {items.map(([k, v]) => (
          <div key={k} className="fact">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
