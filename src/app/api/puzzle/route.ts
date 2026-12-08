import { NextResponse } from "next/server";
import { DataUnavailableError, getDay, today } from "@/lib/server-data.ts";
import { toPuzzleToken } from "@/lib/views.ts";

export const dynamic = "force-dynamic";

/** GET /api/puzzle?day=N : the day's 5 tokens frozen at 48h, with no answers. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const current = today();
  const day = Number(url.searchParams.get("day") ?? current);
  if (!Number.isInteger(day) || day < 1 || day > current) {
    return NextResponse.json({ error: "No puzzle for that day." }, { status: 404 });
  }
  try {
    const puzzle = getDay(day);
    if (!puzzle) return NextResponse.json({ error: "No puzzle for that day." }, { status: 404 });
    return NextResponse.json({
      day,
      today: current,
      commitment: puzzle.hash,
      tokens: puzzle.tokens.map(toPuzzleToken),
    });
  } catch (e) {
    if (e instanceof DataUnavailableError) return NextResponse.json({ error: e.message }, { status: 503 });
    throw e;
  }
}
