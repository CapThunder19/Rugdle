/**
 * Server-only access to the dataset and today's puzzle. Answers never leave the server
 * until a player submits guesses (or the day is over).
 */
import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Dataset, DatasetToken } from "./dataset-types.ts";
import type { Outcome } from "./features.ts";
import {
  commitmentHash,
  commitmentPreimage,
  dayNumber,
  daySalt,
  puzzleIds,
  type PoolByOutcome,
} from "./puzzles.ts";
import { computeClassMeans, type ClassMeans } from "./tells.ts";

let cache: { dataset: Dataset; byId: Map<string, DatasetToken>; pool: PoolByOutcome; means: ClassMeans } | null = null;

export class DataUnavailableError extends Error {}

export function loadData() {
  if (cache) return cache;
  // RUGDLE_DATASET lets tests point the app at another dataset file.
  const file = process.env.RUGDLE_DATASET || join(process.cwd(), "data", "dataset.json");
  if (!existsSync(file)) {
    throw new DataUnavailableError(
      "Dataset not built yet. Run `npm run data:collect` and `npm run data:build` (needs COINGECKO_API_KEY).",
    );
  }
  const dataset = JSON.parse(readFileSync(file, "utf8")) as Dataset;
  const byId = new Map(dataset.tokens.map((t) => [t.id, t]));
  const pool: PoolByOutcome = { rug: [], neither: [], rocket: [] };
  for (const t of dataset.tokens) pool[t.outcome].push(t.id);
  for (const o of Object.keys(pool) as Outcome[]) pool[o].sort();
  cache = { dataset, byId, pool, means: computeClassMeans(dataset.tokens) };
  return cache;
}

export function puzzleSecret(): string {
  const s = process.env.PUZZLE_SECRET;
  if (!s || s.length < 16) throw new DataUnavailableError("PUZZLE_SECRET is missing or shorter than 16 characters.");
  return s;
}

export type DayPuzzle = {
  day: number;
  tokens: DatasetToken[];
  answers: Outcome[];
  hash: string;
  preimage: string;
};

export function getDay(day: number): DayPuzzle | null {
  if (!Number.isInteger(day) || day < 1) return null;
  const { byId, pool } = loadData();
  const secret = puzzleSecret();
  const ids = puzzleIds(secret, pool, day);
  if (!ids) return null;
  const tokens = ids.map((id) => byId.get(id)!);
  const answers = tokens.map((t) => t.outcome);
  const preimage = commitmentPreimage(day, ids, answers, daySalt(secret, day));
  return { day, tokens, answers, hash: commitmentHash(preimage), preimage };
}

export function today() {
  return dayNumber();
}
