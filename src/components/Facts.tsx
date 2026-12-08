"use client";

import type { PuzzleToken } from "@/lib/views";
import { compact, signedPct, usd } from "@/lib/format";

/** The 48h facts, each with a short "why it matters" note so players learn what to look for. */
export function Facts({ token }: { token: PuzzleToken }) {
  const f = token.facts;
  const items: { label: string; value: string; why: string; warn?: boolean }[] = [
    {
      label: "Market cap",
      value: usd(f.marketCapUsd),
      why: "How much the market valued it at 48h. Tiny caps move fast in both directions.",
    },
    {
      label: "48h volume",
      value: usd(f.volume48hUsd),
      why: "Real trading interest. Volume far above market cap can mean bots churning the same coins.",
    },
    {
      label: "Holders",
      value: compact(f.holders),
      why: "How many wallets hold it. More holders usually means a wider, sturdier base.",
    },
    {
      label: "Holder growth, day 2",
      value: signedPct(f.holderGrowthPct),
      why: "Are new people still arriving? Price rising while holders stall is a classic warning sign.",
    },
    {
      label: "Left launchpad",
      value: f.graduated ? "Yes" : "Not yet",
      why: "Graduating moves trading to a real pool. Many tokens never get there.",
    },
    {
      label: "Mint / freeze",
      value: `${f.mintAuthorityLive ? "Live" : "Revoked"} / ${f.freezeAuthorityLive ? "Live" : "Revoked"}`,
      why: "Live mint authority lets the creator print more tokens; live freeze lets them lock your wallet.",
      warn: f.mintAuthorityLive || f.freezeAuthorityLive,
    },
  ];
  return (
    <dl className="facts">
      {items.map((it) => (
        <div key={it.label} className={`fact ${it.warn ? "warn" : ""}`} tabIndex={0}>
          <dt>
            {it.label} <span className="why-icon" aria-hidden>?</span>
          </dt>
          <dd>{it.value}</dd>
          <span className="why" role="tooltip">{it.why}</span>
        </div>
      ))}
    </dl>
  );
}
