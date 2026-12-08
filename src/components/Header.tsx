"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { openModal } from "@/lib/storage";

const WalletMultiButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false },
);

const NAV = [
  { href: "/", label: "Play" },
  { href: "/archive", label: "Archive" },
  { href: "/twins", label: "Twins" },
  { href: "/how-it-works", label: "How it works" },
];

export function Header() {
  const path = usePathname();
  return (
    <header className="site-header">
      <Link href="/" className="logo" aria-label="Rugdle home">
        <svg viewBox="0 0 64 64" width="26" height="26" aria-hidden>
          <path d="M8 34 L16 30 L22 32 L30 26 L38 40 L46 48 L56 50" fill="none" stroke="var(--rug)" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M8 38 L16 36 L22 33 L30 30 L38 22 L46 16 L56 13" fill="none" stroke="var(--rocket)" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        RUGDLE
      </Link>
      <nav>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={path === n.href ? "active" : ""}>
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="header-actions">
        <button className="icon-btn" onClick={() => openModal("help")} aria-label="How to play" title="How to play">
          ?
        </button>
        <button className="icon-btn" onClick={() => openModal("stats")} aria-label="Your stats" title="Your stats">
          📊
        </button>
        <div className="wallet">
          <WalletMultiButton />
        </div>
      </div>
    </header>
  );
}
