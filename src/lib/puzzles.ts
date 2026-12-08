/**
 * Daily puzzle selection and answer commitments.
 *
 * - Each day gets 5 tokens with a random mix of outcomes (every outcome at least once, at most 3),
 *   so "always guess Rug" can't win and the mix itself gives nothing away.
 * - Selection is derived from PUZZLE_SECRET with HMAC, so it's deterministic for the server but
 *   unpredictable for players. Tokens never repeat across days.
 * - The answer commitment is a SHA-256 hash of the day's token ids + answers + a per-day salt.
 *   It is posted onchain before the day starts; the salt is published after the day ends,
 *   so anyone can check the answers were fixed in advance.
 */
import { createHash, createHmac } from "node:crypto";
import type { Outcome } from "./features.ts";

export const PUZZLE_SIZE = 5;
export const OUTCOMES: Outcome[] = ["rug", "neither", "rocket"];
/** Day #1 is 1 Dec 2026 (UTC). */
export const EPOCH_MS = Date.UTC(2026, 11, 1);
const DAY_MS = 86_400_000;

export function dayNumber(now = Date.now()): number {
  return Math.floor((now - EPOCH_MS) / DAY_MS) + 1;
}
export function dayStartMs(day: number): number {
  return EPOCH_MS + (day - 1) * DAY_MS;
}

/** Deterministic pseudo-random stream from HMAC(secret, label). */
function rng(secret: string, label: string) {
  let counter = 0;
  let buf = Buffer.alloc(0);
  let pos = 0;
  return () => {
    if (pos + 4 > buf.length) {
      buf = createHmac("sha256", secret).update(`${label}:${counter++}`).digest();
      pos = 0;
    }
    const x = buf.readUInt32BE(pos);
    pos += 4;
    return x / 0x1_0000_0000;
  };
}

function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** How many of each outcome appear on a given day. */
export function dayMix(secret: string, day: number): Record<Outcome, number> {
  const rand = rng(secret, `mix:${day}`);
  for (;;) {
    const mix: Record<Outcome, number> = { rug: 1, neither: 1, rocket: 1 };
    for (let i = 3; i < PUZZLE_SIZE; i++) mix[OUTCOMES[Math.floor(rand() * 3)]]++;
    if (Object.values(mix).every((n) => n <= 3)) return mix;
  }
}

export type PoolByOutcome = Record<Outcome, string[]>; // token ids, sorted

/** Token ids for `day`, in display order. Returns null if the dataset has run out of tokens. */
export function puzzleIds(secret: string, pool: PoolByOutcome, day: number): string[] | null {
  const order: Record<Outcome, string[]> = {
    rug: shuffle(pool.rug, rng(secret, "order:rug")),
    neither: shuffle(pool.neither, rng(secret, "order:neither")),
    rocket: shuffle(pool.rocket, rng(secret, "order:rocket")),
  };
  const offset: Record<Outcome, number> = { rug: 0, neither: 0, rocket: 0 };
  for (let d = 1; d < day; d++) {
    const m = dayMix(secret, d);
    for (const o of OUTCOMES) offset[o] += m[o];
  }
  const mix = dayMix(secret, day);
  const picked: string[] = [];
  for (const o of OUTCOMES) {
    const slice = order[o].slice(offset[o], offset[o] + mix[o]);
    if (slice.length < mix[o]) return null;
    picked.push(...slice);
  }
  return shuffle(picked, rng(secret, `display:${day}`));
}

export function daySalt(secret: string, day: number): string {
  return createHmac("sha256", secret).update(`salt:${day}`).digest("hex");
}

/** The exact string that is hashed. Published with the salt after the day ends. */
export function commitmentPreimage(day: number, ids: string[], answers: Outcome[], salt: string): string {
  return `rugdle:v1:${day}:${ids.join(",")}:${answers.join(",")}:${salt}`;
}

export function commitmentHash(preimage: string): string {
  return createHash("sha256").update(preimage).digest("hex");
}

/** Memo text the game authority posts onchain before the day starts. */
export function commitmentMemo(day: number, hash: string): string {
  return `rugdle:v1:answers:${day}:${hash}`;
}
