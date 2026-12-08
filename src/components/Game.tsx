"use client";

import { useCallback, useEffect, useState } from "react";
import type { Outcome } from "@/lib/features";
import type { PuzzleToken } from "@/lib/views";
import { loadSaved, recordStats, saveDay, type Reveal, type Saved } from "@/lib/storage";
import { Chart } from "./Chart";
import { Facts } from "./Facts";
import { LockOnchain } from "./LockOnchain";
import { Results } from "./Results";

type Puzzle = { day: number; today: number; commitment: string; tokens: PuzzleToken[] };

export const CHOICES: { outcome: Outcome; label: string; emoji: string; hint: string; key: string }[] = [
  { outcome: "rug", label: "Rug", emoji: "🪦", hint: "falls 90%+ and stays down", key: "1" },
  { outcome: "neither", label: "Neither", emoji: "😐", hint: "somewhere in between", key: "2" },
  { outcome: "rocket", label: "Rocket", emoji: "🚀", hint: "hits 2x within 7 days", key: "3" },
];
const EMOJI: Record<Outcome, string> = { rug: "🪦", neither: "😐", rocket: "🚀" };

export function Game({ initialDay }: { initialDay?: number }) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved>({ guesses: [null, null, null, null, null], reveal: null });
  const [active, setActive] = useState(0);
  const [revealing, setRevealing] = useState(false);
  const [justRevealed, setJustRevealed] = useState(false);
  const [flash, setFlash] = useState<Outcome | null>(null);

  useEffect(() => {
    const q = initialDay ? `?day=${initialDay}` : "";
    fetch(`/api/puzzle${q}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Could not load the puzzle.");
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
      if (puzzle) saveDay(puzzle.day, next);
    },
    [puzzle],
  );

  const guess = useCallback(
    (o: Outcome) => {
      const guesses = [...saved.guesses];
      guesses[active] = o;
      persist({ ...saved, guesses });
      setFlash(o);
      setTimeout(() => setFlash(null), 350);
      const next = guesses.findIndex((g, i) => g === null && i > active);
      const anyLeft = guesses.findIndex((g) => g === null);
      const target = next !== -1 ? next : anyLeft !== -1 ? anyLeft : active;
      if (target !== active) setTimeout(() => setActive(target), 220);
    },
    [saved, active, persist],
  );

  const reveal = useCallback(async () => {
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
      recordStats(puzzle.day, (j as Reveal).score, puzzle.day === puzzle.today);
      setJustRevealed(true);
      persist({ ...saved, reveal: j as Reveal });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRevealing(false);
    }
  }, [puzzle, saved, persist]);

  const allGuessed = saved.guesses.every((g) => g !== null);

  // Keyboard: 1/2/3 to call, arrows to move between tokens, Enter to reveal.
  useEffect(() => {
    if (!puzzle || saved.reveal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || document.querySelector(".modal")) return;
      const choice = CHOICES.find((c) => c.key === e.key);
      if (choice) return guess(choice.outcome);
      if (e.key === "ArrowRight") setActive((a) => Math.min(a + 1, 4));
      if (e.key === "ArrowLeft") setActive((a) => Math.max(a - 1, 0));
      if (e.key === "Enter" && allGuessed && !revealing) reveal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [puzzle, saved.reveal, guess, allGuessed, revealing, reveal]);

  if (error) return <div className="panel error">{error}</div>;
  if (!puzzle) return <Skeleton />;
  if (saved.reveal) return <Results day={puzzle.day} isToday={puzzle.day === puzzle.today} saved={saved} animate={justRevealed} />;

  const token = puzzle.tokens[active];
  const done = saved.guesses.filter(Boolean).length;
  const isArchive = puzzle.day !== puzzle.today;

  return (
    <div className="game">
      <div className="day-row">
        <div className="day-meta">
          <span className="day-label">Rugdle #{puzzle.day}</span>
          {isArchive && <span className="tag">Practice · past day</span>}
        </div>
        <div className="slots" role="tablist">
          {puzzle.tokens.map((t, i) => (
            <button
              key={t.slot}
              role="tab"
              aria-selected={i === active}
              className={`slot ${i === active ? "active" : ""} ${saved.guesses[i] ? `done ${saved.guesses[i]}` : ""}`}
              onClick={() => setActive(i)}
              aria-label={`Token ${t.slot}${saved.guesses[i] ? `, called ${saved.guesses[i]}` : ""}`}
            >
              {saved.guesses[i] ? EMOJI[saved.guesses[i]!] : t.slot}
            </button>
          ))}
        </div>
      </div>
      <div className="progress" aria-label={`${done} of 5 called`}>
        <div className="progress-fill" style={{ width: `${(done / 5) * 100}%` }} />
      </div>

      <section key={active} className={`card play-card ${flash ? `flash-${flash}` : ""}`}>
        <header className="card-head row">
          <div>
            <h2>Token {token.slot}</h2>
            <span className="muted">48 hours after launch · name hidden · what happens in the next 7 days?</span>
          </div>
          <span className="counter">{active + 1}/5</span>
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
              <kbd className="choice-key">{c.key}</kbd>
              <span className="choice-emoji">{c.emoji}</span>
              <span className="choice-label">{c.label}</span>
              <span className="choice-hint">{c.hint}</span>
            </button>
          ))}
        </div>
      </section>

      {allGuessed ? (
        <section className="card lock-card pop-in">
          <div className="lock-grid">
            {saved.guesses.map((g, i) => (
              <span key={i} className={`lock-tile ${g}`}>
                <small>{puzzle.tokens[i].slot}</small>
                {EMOJI[g!]}
              </span>
            ))}
          </div>
          <h3>All 5 calls are in</h3>
          <p className="muted">Lock them on Solana first for a verifiable score, or reveal straight away. You can still change a call until you reveal.</p>
          <div className="lock-actions">
            <LockOnchain
              day={puzzle.day}
              guesses={saved.guesses as Outcome[]}
              signature={saved.lockSignature ?? null}
              onLocked={(sig) => persist({ ...saved, lockSignature: sig })}
            />
            <button className="btn primary big" onClick={reveal} disabled={revealing}>
              {revealing ? "Revealing…" : "Reveal what happened ↵"}
            </button>
          </div>
        </section>
      ) : (
        <p className="key-hint muted">
          Tip: press <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> to call, <kbd>←</kbd> <kbd>→</kbd> to switch tokens
        </p>
      )}

      <p className="commit-note muted">
        🔒 Today&apos;s answers were locked before the day started. <a href={`/verify?day=${puzzle.day}`}>How to verify</a>
      </p>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="game" aria-busy="true">
      <div className="day-row">
        <span className="skeleton" style={{ width: 110, height: 22 }} />
        <span className="skeleton" style={{ width: 226, height: 40 }} />
      </div>
      <div className="card">
        <span className="skeleton" style={{ width: 120, height: 24 }} />
        <span className="skeleton" style={{ width: "100%", height: 240, marginTop: 14 }} />
        <span className="skeleton" style={{ width: "100%", height: 120, marginTop: 14 }} />
      </div>
    </div>
  );
}
