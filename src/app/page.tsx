import { Game } from "@/components/Game";

export default async function Home({ searchParams }: PageProps<"/">) {
  const { day } = await searchParams;
  const n = Number(day);
  return (
    <>
      <section className="hero">
        <h1>Can you spot the rug?</h1>
        <p className="muted">
          Five real Solana tokens, frozen 48 hours after launch. Call each one, then watch what really happened.
        </p>
      </section>
      <Game initialDay={Number.isInteger(n) && n > 0 ? n : undefined} />
    </>
  );
}
