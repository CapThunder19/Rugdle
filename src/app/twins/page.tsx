import type { Metadata } from "next";
import { Twins } from "@/components/Twins";

export const metadata: Metadata = {
  title: "Twins · Rugdle",
  description: "See what happened to past Solana tokens that looked like the one you're about to buy.",
};

export default function TwinsPage() {
  return (
    <>
      <section className="hero">
        <h1>Déjà rug?</h1>
        <p className="muted">
          Paste a young Solana token. We find the past launches whose first 48 hours looked the most like it, and show
          you what actually happened to them.
        </p>
      </section>
      <Twins />
    </>
  );
}
