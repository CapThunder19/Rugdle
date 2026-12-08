import { NextResponse } from "next/server";
import { DataUnavailableError, getDay, loadData, today } from "@/lib/server-data.ts";
import { toRevealToken } from "@/lib/views.ts";
import { findTell } from "@/lib/tells.ts";
import { OUTCOMES, PUZZLE_SIZE } from "@/lib/puzzles.ts";
import type { Outcome } from "@/lib/features.ts";

export const dynamic = "force-dynamic";

/** POST /api/reveal { day, guesses } : answers, full charts and the tell for each token. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { day?: unknown; guesses?: unknown } | null;
  const day = Number(body?.day);
  const guesses = body?.guesses;
  if (
    !Number.isInteger(day) ||
    day < 1 ||
    day > today() ||
    !Array.isArray(guesses) ||
    guesses.length !== PUZZLE_SIZE ||
    !guesses.every((g) => OUTCOMES.includes(g as Outcome))
  ) {
    return NextResponse.json({ error: "Send the day and one guess per token." }, { status: 400 });
  }
  try {
    const puzzle = getDay(day);
    if (!puzzle) return NextResponse.json({ error: "No puzzle for that day." }, { status: 404 });
    const { dataset, means } = loadData();
    const tokens = puzzle.tokens.map((t, i) =>
      toRevealToken(t, i, findTell(t.features, t.outcome, dataset.stats, means)),
    );
    const correct = tokens.map((t, i) => t.outcome === guesses[i]);
    return NextResponse.json({
      day,
      tokens,
      correct,
      score: correct.filter(Boolean).length,
      lazyScore: puzzle.answers.filter((a) => a === "rug").length, // what "always Rug" would have scored
      commitment: puzzle.hash,
    });
  } catch (e) {
    if (e instanceof DataUnavailableError) return NextResponse.json({ error: e.message }, { status: 503 });
    throw e;
  }
}
