"use client";

import { useCallback, useEffect, useState } from "react";
import { Modal } from "./Modal";
import { Countdown } from "./Countdown";
import { hasSeenHelp, loadStats, markHelpSeen } from "@/lib/storage";
import { useIsClient } from "@/lib/use-client";

/** Global How-to-play and Stats dialogs, opened from the header or the game via `openModal()`. */
export function Modals() {
  const isClient = useIsClient();
  const [requested, setRequested] = useState<"help" | "stats" | null>(null);
  const [introDismissed, setIntroDismissed] = useState(false);

  useEffect(() => {
    const onOpen = (e: Event) => setRequested((e as CustomEvent).detail);
    window.addEventListener("rugdle:open", onOpen);
    return () => window.removeEventListener("rugdle:open", onOpen);
  }, []);

  // First visit to the game: show How to play once.
  const showIntro = isClient && !introDismissed && !hasSeenHelp() && window.location.pathname === "/";
  const open = requested ?? (showIntro ? "help" : null);

  const close = useCallback(() => {
    if (open === "help") markHelpSeen();
    setIntroDismissed(true);
    setRequested(null);
  }, [open]);

  if (open === "help") return <HowToPlay onClose={close} />;
  if (open === "stats") return <StatsModal onClose={close} />;
  return null;
}

function HowToPlay({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="How to play" onClose={onClose}>
      <p className="lead">Five real Solana tokens a day. Can you tell which ones rugged?</p>
      <ol className="steps">
        <li>
          <span className="step-num">1</span>
          <div>
            <b>Study the first 48 hours.</b> Chart, volume, holders and safety facts, exactly as they were 48 hours after launch.
            The name is hidden.
          </div>
        </li>
        <li>
          <span className="step-num">2</span>
          <div>
            <b>Make your call</b> for the next 7 days:
            <div className="mini-choices">
              <span className="pill rug">🪦 Rug: falls 90%+ and stays down</span>
              <span className="pill neither">😐 Neither</span>
              <span className="pill rocket">🚀 Rocket: hits 2x</span>
            </div>
          </div>
        </li>
        <li>
          <span className="step-num">3</span>
          <div>
            <b>Reveal.</b> Watch the chart play forward and learn the tell you should have spotted.
          </div>
        </li>
      </ol>
      <div className="help-tips">
        <p>⌨️ Keys: <kbd>1</kbd> Rug · <kbd>2</kbd> Neither · <kbd>3</kbd> Rocket · <kbd>←</kbd> <kbd>→</kbd> switch token</p>
        <p>🔒 Answers are locked on Solana before each day starts, so nobody can change them, not even us.</p>
        <p>🔍 Holding a token? Try <a href="/twins">Twins</a> to see what happened to tokens like it.</p>
      </div>
      <button className="btn primary wide" onClick={onClose}>
        Let&apos;s play
      </button>
    </Modal>
  );
}

function StatsModal({ onClose }: { onClose: () => void }) {
  const [stats] = useState(loadStats);
  const maxBar = Math.max(...stats.distribution, 1);
  return (
    <Modal title="Your stats" onClose={onClose}>
      <div className="stats big">
        <div><b>{stats.played}</b><span>played</span></div>
        <div><b>{stats.played ? (stats.totalScore / stats.played).toFixed(1) : "–"}</b><span>avg score</span></div>
        <div><b>{stats.streak}</b><span>streak</span></div>
        <div><b>{stats.maxStreak}</b><span>max streak</span></div>
      </div>
      <h3 className="dist-title">Score distribution</h3>
      <div className="dist">
        {[5, 4, 3, 2, 1, 0].map((score) => {
          const n = stats.distribution[score];
          return (
            <div key={score} className="dist-row">
              <span className="dist-score">{score}</span>
              <div className={`dist-bar ${score === 5 ? "perfect" : ""}`} style={{ width: `${Math.max(8, (n / maxBar) * 100)}%` }}>
                {n}
              </div>
            </div>
          );
        })}
      </div>
      <div className="next-row">
        <span className="muted">Next Rugdle in</span>
        <Countdown />
      </div>
      <a className="btn wide" href="/archive">Practice on past days →</a>
    </Modal>
  );
}
