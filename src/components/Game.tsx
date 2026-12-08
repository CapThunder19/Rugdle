"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Outcome } from "@/lib/features";
import type { PuzzleToken, RevealToken } from "@/lib/views";
import { Chart } from "./Chart";
import { compact, multiple, signedPct, usd } from "@/lib/format";
import { LockOnchain } from "./LockOnchain";

type Puzzle = { day: number; today: number; commitment: string; tokens: PuzzleToken[] };
type Reveal = {
  day: number;
  tokens: RevealToken[];
  correct: boolean[];
  score: number;
  lazyScore: number;
  commitment: string;
};
type Saved = { guesses: (Outcome | null)[]; reveal: Reveal | null; lockSignature?: string | null };
type Stats = { played: number; totalScore: number; streak: number; best: number; lastDay: number };

const CHOICES: { outcome: Outcome; label: string; emoji: string; hint: string }[] = [
  { outcome: "rug", label: "Rug", emoji: "🪦", hint: "falls 90%+ and stays down" },
  { outcome: "neither", label: "Neither", emoji: "😐", hint: "somewhere in between" },
  { outcome: "rocket", label: "Rocket", emoji: "🚀", hint: "hits 2x within 7 days" },
];
const VERDICT: Record<Outcome, string> = { rug: "🪦 Rug", neither: "😐 Neither", rocket: "🚀 Rocket" };

const key = (day: number) => `rugdle:v1:day:${day}`;
const STATS_KEY = "rugdle:v1:stats";

function loadSaved(day: number): Saved {
  try {
    const raw = localStorage.getItem(key(day));
    if (raw) return JSON.parse(raw) as Saved;
  } catch {}
  return { guesses: [null, null, null, null, null], reveal: null };
}

function recordStats(day: number, score: number): Stats {
  let s: Stats = { played: 0, totalScore: 0, streak: 0, best: 0, lastDay: 0 };
  try {
    s = { ...s, ...JSON.parse(localStorage.getItem(STATS_KEY) ?? "{}") };
  } catch {}
  if (s.lastDay !== day) {
    s.played += 1;
    s.totalScore += score;
    s.streak = s.lastDay === day - 1 ? s.streak + 1 : 1;
    s.best = Math.max(s.best, score);
    s.lastDay = day;
    localStorage.setItem(STATS_KEY, JSON.stringify(s));
  }
  return s;
}

export function Game({ initialDay }: { initialDay?: number }) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved>({ guesses: [null, null, null, null, null], reveal: null });
  const [active, setActive] = useState(0);
  const [revealing, setRevealing] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    const q = initialDay ? `?day=${initialDay}` : "";
    fetch(`/api/puzzle${q}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Could not load today's puzzle.");
        return j as Puzzle;
      })
      .then((p) => {
        setPuzzle(p);
        const s = loadSaved(p.day);
        setSaved(s);
        const next = s.guesses.findIndex((g) => g === null);
        setActive(next === -1 ? 0 : next);
      })
      .catch((e: Error) => setError(e.message));
  }, [initialDay]);

  const persist = useCallback(
    (next: Saved) => {
      setSaved(next);
      if (puzzle) localStorage.setItem(key(puzzle.day), JSON.stringify(next));
    },
    [puzzle],
  );

  const guess = (o: Outcome) => {
    const guesses = [...saved.guesses];
    guesses[active] = o;
    persist({ ...saved, guesses });
    const next = guesses.findIndex((g, i) => g === null && i > active);
    const anyLeft = guesses.findIndex((g) => g === null);
    setActive(next !== -1 ? next : anyLeft !== -1 ? anyLeft : active);
  };

  const reveal = async () => {
    if (!puzzle) return;
    setRevealing(true);
    try {
      const r = await fetch("/api/reveal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ day: puzzle.day, guesses: saved.guesses }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      persist({ ...saved, reveal: j as Reveal });
      setStats(recordStats(puzzle.day, (j as Reveal).score));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRevealing(false);
    }
  };

  useEffect(() => {
    if (saved.reveal && !stats) {
      try {
        setStats(JSON.parse(localStorage.getItem(STATS_KEY) ?? "null"));
      } catch {}
    }
  }, [saved.reveal, stats]);

  const allGuessed = saved.guesses.every((g) => g !== null);

  if (error) return <div className="panel error">{error}</div>;
  if (!puzzle) return <div className="panel loading">Loading today&apos;s tokens…</div>;

  if (saved.reveal) {
    return <Results puzzle={puzzle} saved={saved} stats={stats} />;
  }

  const token = puzzle.tokens[active];
  return (
    <div className="game">
      <div className="day-row">
        <span className="day-label">Rugdle #{puzzle.day}</span>
        <div className="slots">
          {puzzle.tokens.map((t, i) => (
            <button
              key={t.slot}
              className={`slot ${i === active ? "active" : ""} ${saved.guesses[i] ? "done" : ""}`}
              onClick={() => setActive(i)}
              aria-label={`Token ${t.slot}`}
            >
              {saved.guesses[i] ? CHOICES.find((c) => c.outcome === saved.guesses[i])!.emoji : t.slot}
            </button>
          ))}
        </div>
      </div>

      <section className="card">
        <header className="card-head">
          <h2>Token {token.slot}</h2>
          <span className="muted">48 hours after launch. Name hidden. What happens in the next 7 days?</span>
        </header>
        <Chart series={token.series} volume={token.volume} totalHours={48} />
        <Facts token={token} />
        <div className="choices">
          {CHOICES.map((c) => (
            <button
              key={c.outcome}
              className={`choice ${c.outcome} ${saved.guesses[active] === c.outcome ? "picked" : ""}`}
              onClick={() => guess(c.outcome)}
            >
              <span className="choice-emoji">{c.emoji}</span>
              <span className="choice-label">{c.label}</span>
              <span className="choice-hint">{c.hint}</span>
            </button>
          ))}
        </div>
      </section>

      {allGuessed && (
        <section className="card lock-card">
          <h3>All 5 calls are in</h3>
          <p className="muted">
            Lock them on Solana before you see the answers to get a verifiable score, or just reveal.
          </p>
          <div className="lock-actions">
            <LockOnchain
              day={puzzle.day}
              guesses={saved.guesses as Outcome[]}
              signature={saved.lockSignature ?? null}
              onLocked={(sig) => persist({ ...saved, lockSignature: sig })}
            />
            <button className="btn primary" onClick={reveal} disabled={revealing}>
              {revealing ? "Revealing…" : "Reveal what happened"}
            </button>
          </div>
        </section>
      )}

      <p className="commit-note muted">
        Today&apos;s answers were fixed in advance. Commitment <code>{puzzle.commitment.slice(0, 16)}…</code>{" "}
        <a href={`/api/commitment?day=${puzzle.day}`}>verify</a>
      </p>
    </div>
  );
}

function Facts({ token }: { token: PuzzleToken }) {
  const f = token.facts;
  const items: [string, string, string?][] = [
    ["Market cap", usd(f.marketCapUsd)],
    ["48h volume", usd(f.volume48hUsd)],
    ["Holders", compact(f.holders)],
    ["Holder growth, day 2", signedPct(f.holderGrowthPct)],
    ["Left launchpad", f.graduated ? "Yes" : "Not yet"],
    ["Mint / freeze authority", `${f.mintAuthorityLive ? "Live ⚠️" : "Revoked"} / ${f.freezeAuthorityLive ? "Live ⚠️" : "Revoked"}`],
  ];
  return (
    <dl className="facts">
      {items.map(([k, v]) => (
        <div key={k} className="fact">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Results({ puzzle, saved, stats }: { puzzle: Puzzle; saved: Saved; stats: Stats | null }) {
  const r = saved.reveal!;
  const [copied, setCopied] = useState(false);
  const grid = r.correct.map((c) => (c ? "🟩" : "🟥")).join("");
  const shareText = useMemo(() => {
    const beat = r.score > r.lazyScore ? `Beat the "always Rug" guesser (${r.lazyScore}/5)` : `"Always Rug" got ${r.lazyScore}/5`;
    return `Rugdle #${r.day} ${r.score}/5\n${grid}\n${beat}${saved.lockSignature ? "\nLocked onchain ✅" : ""}`;
  }, [r, grid, saved.lockSignature]);
  const url = typeof window !== "undefined" ? window.location.origin : "";

  const copy = async () => {
    await navigator.clipboard.writeText(`${shareText}\n${url}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="game">
      <section className="card summary">
        <div className="score">
          <span className="score-num">{r.score}/5</span>
          <span className="grid">{grid}</span>
        </div>
        <p className="muted">
          {r.score > r.lazyScore
            ? `You beat the lazy "always Rug" guesser, who got ${r.lazyScore}/5.`
            : r.score === r.lazyScore
              ? `You tied the lazy "always Rug" guesser (${r.lazyScore}/5).`
              : `The lazy "always Rug" guesser got ${r.lazyScore}/5. Read the tells below.`}
        </p>
        {stats && (
          <div className="stats">
            <div><b>{stats.played}</b><span>played</span></div>
            <div><b>{stats.streak}</b><span>streak</span></div>
            <div><b>{stats.played ? (stats.totalScore / stats.played).toFixed(1) : "–"}</b><span>avg score</span></div>
            <div><b>{stats.best}</b><span>best</span></div>
          </div>
        )}
        <div className="lock-actions">
          <button className="btn primary" onClick={copy}>{copied ? "Copied ✓" : "Copy result"}</button>
          <a
            className="btn"
            href={`https://x.com/intent/post?text=${encodeURIComponent(shareText + "\n" + url)}`}
            target="_blank"
            rel="noreferrer"
          >
            Post on X
          </a>
          <a className="btn" href="/twins">Check a live token →</a>
        </div>
        {saved.lockSignature && (
          <p className="muted small">
            Guesses locked onchain before the reveal: <code>{saved.lockSignature.slice(0, 20)}…</code>
          </p>
        )}
      </section>

      {r.tokens.map((t, i) => (
        <section key={t.slot} className={`card reveal ${t.outcome}`}>
          <header className="card-head">
            <h2>
              Token {t.slot}: {t.image && <img src={t.image} alt="" className="token-img" />}
              {t.name} <span className="muted">${t.symbol}</span>
            </h2>
            <span className={`verdict ${r.correct[i] ? "right" : "wrong"}`}>
              {VERDICT[t.outcome]} · you said {VERDICT[saved.guesses[i]!]} {r.correct[i] ? "✓" : "✗"}
            </span>
          </header>
          <Chart series={t.fullSeries} volume={t.fullVolume} totalHours={t.fullSeries.length} outcome={t.outcome} />
          <div className="reveal-meta">
            <span>Best: <b>{multiple(t.maxMultiple)}</b></span>
            <span>Worst: <b>{multiple(t.minMultiple)}</b></span>
            <span>After 7 days: <b>{multiple(t.endMultiple)}</b></span>
            <a href={`https://www.geckoterminal.com/solana/tokens/${t.address}`} target="_blank" rel="noreferrer">
              View on GeckoTerminal ↗
            </a>
          </div>
          {t.tell && <p className="tell"><b>The tell:</b> {t.tell}</p>}
        </section>
      ))}
      <p className="commit-note muted">
        Answers for #{puzzle.day} were committed in advance: <a href={`/api/commitment?day=${puzzle.day}`}>check the commitment</a>
      </p>
    </div>
  );
}
