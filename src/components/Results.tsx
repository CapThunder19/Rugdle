"use client";

import { useEffect, useMemo, useState } from "react";
import type { Outcome } from "@/lib/features";
import { loadStats, openModal, type Saved } from "@/lib/storage";
import { multiple } from "@/lib/format";
import { explorerTx } from "@/lib/solana-config";
import { Chart } from "./Chart";
import { Countdown } from "./Countdown";
import { Confetti } from "./Confetti";

const VERDICT: Record<Outcome, string> = { rug: "🪦 Rug", neither: "😐 Neither", rocket: "🚀 Rocket" };
const STAMP: Record<Outcome, string> = { rug: "RUGGED", neither: "MEH", rocket: "MOONED" };
const STEP_MS = 1100;

export function Results({ day, isToday, saved, animate }: { day: number; isToday: boolean; saved: Saved; animate: boolean }) {
  const r = saved.reveal!;
  const [shown, setShown] = useState(animate ? 0 : r.tokens.length);
  const [stats] = useState(loadStats); // Results only renders in the browser, after the reveal
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (shown >= r.tokens.length) return;
    const id = setTimeout(() => setShown((s) => s + 1), shown === 0 ? 400 : STEP_MS);
    return () => clearTimeout(id);
  }, [shown, r.tokens.length]);

  const finished = shown >= r.tokens.length;
  const liveScore = r.correct.slice(0, shown).filter(Boolean).length;
  const grid = r.correct.map((c) => (c ? "🟩" : "🟥")).join("");
  const url = typeof window !== "undefined" ? window.location.origin : "";
  const shareText = useMemo(() => {
    const beat = r.score > r.lazyScore ? `Beat "always Rug" (${r.lazyScore}/5) 🧠` : `"Always Rug" got ${r.lazyScore}/5`;
    return `Rugdle #${r.day} ${r.score}/5\n${grid}\n${beat}${saved.lockSignature ? "\n🔒 Locked onchain" : ""}`;
  }, [r, grid, saved.lockSignature]);

  const share = async () => {
    const text = `${shareText}\n${url}`;
    try {
      if (navigator.share && /Mobi/i.test(navigator.userAgent)) await navigator.share({ text });
      else await navigator.clipboard.writeText(text);
      setToast("Copied to clipboard");
    } catch {
      setToast("Couldn't copy");
    }
    setTimeout(() => setToast(null), 1600);
  };

  const headline =
    r.score === 5 ? "Perfect read. 🎯" : r.score > r.lazyScore ? "Sharp eyes." : r.score === r.lazyScore ? "Coin-flip territory." : "The market got you.";

  return (
    <div className="game">
      {finished && animate && r.score === 5 && <Confetti />}
      <section className="card summary">
        <span className="day-label">Rugdle #{day}{!isToday && " · practice"}</span>
        <div className="score">
          <span className="score-num">
            {liveScore}
            <small>/5</small>
          </span>
          <div className="grid-tiles">
            {r.correct.map((c, i) => (
              <span key={i} className={`tile ${i < shown ? (c ? "right flip" : "wrong flip") : "hidden"}`} style={{ animationDelay: "0ms" }} />
            ))}
          </div>
        </div>
        <p className={`headline ${finished ? "show" : ""}`}>{finished ? headline : "Revealing…"}</p>
        {finished && (
          <div className="pop-in">
            <p className="muted">
              {r.score > r.lazyScore
                ? `You beat the lazy "always Rug" guesser (${r.lazyScore}/5).`
                : `The lazy "always Rug" guesser got ${r.lazyScore}/5. Read the tells below.`}
            </p>
            {stats && isToday && (
              <div className="stats">
                <div><b>{stats.played}</b><span>played</span></div>
                <div><b>{stats.streak}</b><span>streak 🔥</span></div>
                <div><b>{stats.played ? (stats.totalScore / stats.played).toFixed(1) : "–"}</b><span>avg</span></div>
                <div><b>{stats.maxStreak}</b><span>max streak</span></div>
              </div>
            )}
            <div className="lock-actions center">
              <button className="btn primary big" onClick={share}>Share result</button>
              <a className="btn" href={`https://x.com/intent/post?text=${encodeURIComponent(shareText + "\n" + url)}`} target="_blank" rel="noreferrer">
                Post on X
              </a>
              <button className="btn" onClick={() => openModal("stats")}>📊 Stats</button>
            </div>
            <p className="next-line muted">
              Next Rugdle in <Countdown /> · <a href="/archive">play past days</a> · <a href="/twins">check a live token</a>
            </p>
            {saved.lockSignature && (
              <p className="muted small">
                🔒 Your calls were locked onchain before the reveal:{" "}
                <a href={explorerTx(saved.lockSignature)} target="_blank" rel="noreferrer">view transaction</a>
              </p>
            )}
          </div>
        )}
      </section>

      {r.tokens.map((t, i) =>
        i < shown ? (
          <section key={t.slot} className={`card reveal ${t.outcome} ${animate ? "deal-in" : ""}`}>
            <span className={`stamp ${t.outcome}`}>{STAMP[t.outcome]}</span>
            <header className="card-head">
              <h2>
                <span className="slot-badge">{t.slot}</span>
                {t.image && (
                  // External token logos from CoinGecko; the image optimizer is off for this app.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.image} alt="" className="token-img" />
                )}
                {t.name} <span className="muted">${t.symbol}</span>
              </h2>
              <span className={`verdict ${r.correct[i] ? "right" : "wrong"}`}>
                {r.correct[i] ? "✓ You called it" : `✗ You said ${VERDICT[saved.guesses[i]!]}`} · it was {VERDICT[t.outcome]}
              </span>
            </header>
            <Chart series={t.fullSeries} volume={t.fullVolume} totalHours={t.fullSeries.length} outcome={t.outcome} />
            <div className="reveal-meta">
              <span>Best <b>{multiple(t.maxMultiple)}</b></span>
              <span>Worst <b>{multiple(t.minMultiple)}</b></span>
              <span>After 7 days <b>{multiple(t.endMultiple)}</b></span>
              <a href={`https://www.geckoterminal.com/solana/tokens/${t.address}`} target="_blank" rel="noreferrer">
                GeckoTerminal ↗
              </a>
            </div>
            {t.tell && (
              <p className="tell">
                <span className="tell-label">💡 The tell</span> {t.tell}
              </p>
            )}
          </section>
        ) : (
          <section key={t.slot} className="card card-back" aria-hidden>
            <span className="slot-badge">{t.slot}</span>
            <span className="muted">?</span>
          </section>
        ),
      )}

      <p className="commit-note muted">
        🔒 Answers for #{day} were locked before the day started. <a href={`/verify?day=${day}`}>Verify</a>
      </p>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
