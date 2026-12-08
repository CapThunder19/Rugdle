import { NextResponse } from "next/server";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DataUnavailableError, getDay, today } from "@/lib/server-data.ts";
import { commitmentMemo } from "@/lib/puzzles.ts";

export const dynamic = "force-dynamic";

type CommitmentLog = Record<string, { signature: string; cluster: string; postedAt: string }>;

/**
 * GET /api/commitment?day=N
 * The answer hash and the onchain transaction that recorded it. Once the day is over, also the
 * preimage (token ids + answers + salt), so anyone can recompute the hash and check it.
 */
export async function GET(req: Request) {
  const day = Number(new URL(req.url).searchParams.get("day") ?? today());
  try {
    const puzzle = getDay(day);
    if (!puzzle) return NextResponse.json({ error: "No puzzle for that day." }, { status: 404 });
    const logFile = join(process.cwd(), "data", "commitments.json");
    const log: CommitmentLog = existsSync(logFile) ? JSON.parse(readFileSync(logFile, "utf8")) : {};
    const over = day < today();
    return NextResponse.json({
      day,
      hash: puzzle.hash,
      memo: commitmentMemo(day, puzzle.hash),
      onchain: log[String(day)] ?? null,
      preimage: over ? puzzle.preimage : null,
      howToVerify: over
        ? "sha256(preimage) must equal hash, and the memo must appear onchain before the day started."
        : "The preimage is published after the day ends.",
    });
  } catch (e) {
    if (e instanceof DataUnavailableError) return NextResponse.json({ error: e.message }, { status: 503 });
    throw e;
  }
}
