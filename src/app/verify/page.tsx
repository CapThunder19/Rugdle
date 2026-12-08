import type { Metadata } from "next";
import { Verify } from "@/components/Verify";

export const metadata: Metadata = {
  title: "Verify · Rugdle",
  description: "Check that a day's answers were locked on Solana before the day started.",
};

export default async function VerifyPage({ searchParams }: PageProps<"/verify">) {
  const { day } = await searchParams;
  const n = Number(day);
  return (
    <>
      <section className="hero">
        <h1>Verify the answers</h1>
        <p className="muted">
          Every day&apos;s answers are hashed and posted on Solana before the day starts. Check it yourself: your browser
          recomputes the hash.
        </p>
      </section>
      <Verify initialDay={Number.isInteger(n) && n > 0 ? n : undefined} />
    </>
  );
}
