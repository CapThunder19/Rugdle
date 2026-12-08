"use client";

import { useEffect, useState } from "react";
import { dayNumber } from "@/lib/days";
import { explorerTx } from "@/lib/solana-config";

type Commitment = {
  day: number;
  hash: string;
  memo: string;
  onchain: { signature: string; cluster: string; postedAt: string } | null;
  preimage: string | null;
};

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function Verify({ initialDay }: { initialDay?: number }) {
  const today = dayNumber();
  const [day, setDay] = useState(initialDay ?? Math.max(1, today - 1));
  // Results are keyed by day, so switching days never shows stale data.
  const [result, setResult] = useState<{
    day: number;
    data: Commitment | null;
    recomputed: string | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/commitment?day=${day}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        const recomputed = j.preimage ? await sha256Hex(j.preimage) : null;
        if (!cancelled) setResult({ day, data: j, recomputed, error: null });
      })
      .catch((e: Error) => !cancelled && setResult({ day, data: null, recomputed: null, error: e.message }));
    return () => {
      cancelled = true;
    };
  }, [day]);

  const current = result?.day === day ? result : null;
  const data = current?.data ?? null;
  const recomputed = current?.recomputed ?? null;
  const error = current?.error ?? null;

  const match = data && recomputed ? recomputed === data.hash : null;

  return (
    <div className="game">
      <div className="card verify-pick">
        <label htmlFor="day">Rugdle #</label>
        <input id="day" type="number" min={1} max={today} value={day} onChange={(e) => setDay(Number(e.target.value) || 1)} />
        <div className="verify-nav">
          <button className="btn" onClick={() => setDay((d) => Math.max(1, d - 1))}>←</button>
          <button className="btn" onClick={() => setDay((d) => Math.min(today, d + 1))}>→</button>
        </div>
      </div>
      {error && <div className="panel error">{error}</div>}
      {data && (
        <section className="card verify">
          <Step n={1} title="The hash posted before the day started" ok={data.onchain ? true : null}>
            <code className="hash">{data.hash}</code>
            {data.onchain ? (
              <p className="muted small">
                Posted on Solana {data.onchain.cluster} at {new Date(data.onchain.postedAt).toUTCString()} ·{" "}
                <a href={explorerTx(data.onchain.signature)} target="_blank" rel="noreferrer">view memo on Solana Explorer ↗</a>
              </p>
            ) : (
              <p className="muted small">This day&apos;s memo hasn&apos;t been posted onchain yet.</p>
            )}
          </Step>
          <Step n={2} title="The answers, revealed after the day ended" ok={data.preimage ? true : null}>
            {data.preimage ? (
              <code className="hash">{data.preimage}</code>
            ) : (
              <p className="muted small">Published once day #{data.day} is over. Come back tomorrow.</p>
            )}
          </Step>
          <Step n={3} title="Your browser recomputes SHA-256(answers)" ok={match}>
            {recomputed ? (
              <>
                <code className="hash">{recomputed}</code>
                <p className={`verify-result ${match ? "ok" : "bad"}`}>
                  {match ? "✓ Match. These answers were fixed before the day began." : "✗ Mismatch."}
                </p>
              </>
            ) : (
              <p className="muted small">Waiting for the answers to be published.</p>
            )}
          </Step>
        </section>
      )}
    </div>
  );
}

function Step({ n, title, ok, children }: { n: number; title: string; ok: boolean | null; children: React.ReactNode }) {
  return (
    <div className="verify-step">
      <span className={`step-num ${ok === true ? "ok" : ok === false ? "bad" : ""}`}>{ok === true ? "✓" : n}</span>
      <div>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}
