import { ACTIONS_HEADERS, actionError, actionJson, originOf } from "@/lib/actions.ts";
import { getDay, loadData, today } from "@/lib/server-data.ts";
import { findTell } from "@/lib/tells.ts";
import { SLOTS } from "@/lib/views.ts";
import { multiple } from "@/lib/format.ts";
import type { Outcome } from "@/lib/features.ts";

export const dynamic = "force-dynamic";

const LABELS: Record<Outcome, string> = { rug: "🪦 RUG", neither: "😐 NEITHER", rocket: "🚀 ROCKET" };

export function OPTIONS() {
  return new Response(null, { headers: ACTIONS_HEADERS });
}

/** Called by the Blink client after the guess transaction confirms: show the answer. */
export async function POST(req: Request) {
  const q = new URL(req.url).searchParams;
  const day = Number(q.get("day"));
  const slot = Number(q.get("slot"));
  const guess = q.get("guess") as Outcome;
  const puzzle = day <= today() ? getDay(day) : null;
  const token = puzzle?.tokens[slot];
  if (!token) return actionError("No puzzle here.", 404);

  const { dataset, means } = loadData();
  const tell = findTell(token.features, token.outcome, dataset.stats, means);
  const right = guess === token.outcome;
  const next = slot + 1 < SLOTS.length ? `${originOf(req)}/play?slot=${slot + 1}` : originOf(req);

  return actionJson({
    type: "completed",
    icon: `${originOf(req)}/api/og/chart?day=${day}&slot=${slot}&reveal=1`,
    title: `${right ? "✅ Correct" : "❌ Not quite"}: it was a ${LABELS[token.outcome]} ($${token.symbol})`,
    description:
      `Best ${multiple(token.maxMultiple)}, worst ${multiple(token.minMultiple)}, ` +
      `${multiple(token.endMultiple)} after 7 days. ${tell ? `The tell: ${tell} ` : ""}` +
      `Next token: ${next}`,
    label: right ? "Nice call" : "Better luck next time",
  });
}
