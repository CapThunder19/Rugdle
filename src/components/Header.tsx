"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";

const WalletMultiButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false },
);

const NAV = [
  { href: "/", label: "Play" },
  { href: "/twins", label: "Twins" },
  { href: "/how-it-works", label: "How it works" },
];

export function Header() {
  const path = usePathname();
  return (
    <header className="site-header">
      <Link href="/" className="logo">
        <span className="logo-mark">🪦🚀</span> RUGDLE
      </Link>
      <nav>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={path === n.href ? "active" : ""}>
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="wallet">
        <WalletMultiButton />
      </div>
    </header>
  );
}
