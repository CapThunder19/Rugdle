import { PublicKey, Transaction, TransactionInstruction, Connection } from "@solana/web3.js";
import { ACTIONS_HEADERS, actionError, actionJson, originOf } from "@/lib/actions.ts";
import { DataUnavailableError, getDay, today } from "@/lib/server-data.ts";
import { MEMO_PROGRAM_ID, RPC_URL } from "@/lib/solana-config.ts";
import { OUTCOMES } from "@/lib/puzzles.ts";
import { SLOTS, toPuzzleToken } from "@/lib/views.ts";
import { usd, compact, signedPct } from "@/lib/format.ts";
import type { Outcome } from "@/lib/features.ts";

export const dynamic = "force-dynamic";

const LABELS: Record<Outcome, string> = { rug: "🪦 Rug", neither: "😐 Neither", rocket: "🚀 Rocket" };

function parse(req: Request) {
  const q = new URL(req.url).searchParams;
  const day = Number(q.get("day") ?? today());
  const slot = Number(q.get("slot") ?? 0);
  return { day, slot, guess: q.get("guess") as Outcome | null };
}

/** GET: one of today's tokens as a Blink with Rug / Neither / Rocket buttons. */
export async function GET(req: Request) {
  const { day, slot } = parse(req);
  try {
    const puzzle = day <= today() ? getDay(day) : null;
    const token = puzzle?.tokens[slot];
    if (!puzzle || !token) return actionError("No puzzle here.", 404);
    const view = toPuzzleToken(token, slot);
    const origin = originOf(req);
    const f = view.facts;
    return actionJson({
      type: "action",
      icon: `${origin}/api/og/chart?day=${day}&slot=${slot}`,
      title: `Rugdle #${day} · Token ${SLOTS[slot]}: Rug or Rocket?`,
      description:
        `48 hours after launch: market cap ${usd(f.marketCapUsd)}, ${compact(f.holders)} holders ` +
        `(${signedPct(f.holderGrowthPct)} on day 2), ${usd(f.volume48hUsd)} volume. ` +
        `What happens in the next 7 days? Your call is signed onchain, then we show you the answer.`,
      label: "Make your call",
      links: {
        actions: OUTCOMES.map((o) => ({
          type: "transaction",
          label: LABELS[o],
          href: `/api/actions/play?day=${day}&slot=${slot}&guess=${o}`,
        })),
      },
    });
  } catch (e) {
    if (e instanceof DataUnavailableError) return actionError("Rugdle is warming up. Try again soon.", 503);
    throw e;
  }
}

export function OPTIONS() {
  return new Response(null, { headers: ACTIONS_HEADERS });
}

/** POST: returns a memo transaction recording the call, then chains to the result. */
export async function POST(req: Request) {
  const { day, slot, guess } = parse(req);
  if (!guess || !OUTCOMES.includes(guess)) return actionError("Pick Rug, Neither or Rocket.");
  const body = (await req.json().catch(() => ({}))) as { account?: string };
  let account: PublicKey;
  try {
    account = new PublicKey(body.account ?? "");
  } catch {
    return actionError("Invalid account.");
  }
  if (!getDay(day)?.tokens[slot]) return actionError("No puzzle here.", 404);

  const connection = new Connection(RPC_URL, "confirmed");
  const { blockhash } = await connection.getLatestBlockhash();
  const tx = new Transaction({ feePayer: account, recentBlockhash: blockhash }).add(
    new TransactionInstruction({
      programId: MEMO_PROGRAM_ID,
      keys: [{ pubkey: account, isSigner: true, isWritable: false }],
      data: Buffer.from(`rugdle:v1:blink:${day}:${SLOTS[slot]}:${guess}`),
    }),
  );
  return actionJson({
    type: "transaction",
    transaction: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"),
    message: `Locked in: ${LABELS[guess]}`,
    links: {
      next: { type: "post", href: `/api/actions/play/result?day=${day}&slot=${slot}&guess=${guess}` },
    },
  });
}
