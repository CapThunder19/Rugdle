/**
 * Posts each upcoming day's answer commitment to Solana as a memo, BEFORE the day starts.
 *
 *   node scripts/commit-days.ts --new-keypair     # create an authority wallet (prints the secret once)
 *   node scripts/commit-days.ts --days=14         # commit the next 14 days, starting tomorrow
 *
 * Only days that haven't started yet are committed by default, so every posted hash really was
 * fixed in advance. Pass --include-today to also commit today's (already running) puzzle.
 *
 * Needs data/dataset.json, PUZZLE_SECRET and AUTHORITY_SECRET_KEY. Writes data/commitments.json,
 * which the app shows next to every puzzle so players can check the answers were fixed in advance.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import bs58 from "bs58";
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
  clusterApiUrl,
  sendAndConfirmTransaction,
  type Cluster,
} from "@solana/web3.js";
import type { Dataset } from "../src/lib/dataset-types.ts";
import { buildPuzzlePool } from "../src/lib/puzzle-pool.ts";
import {
  commitmentHash,
  commitmentMemo,
  commitmentPreimage,
  dayNumber,
  daySalt,
  puzzleIds,
} from "../src/lib/puzzles.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const args = process.argv.slice(2);
if (args.includes("--new-keypair")) {
  const kp = Keypair.generate();
  console.log(`Public key:  ${kp.publicKey.toBase58()}`);
  console.log(`Secret key:  ${bs58.encode(kp.secretKey)}`);
  console.log("\nPut the secret in .env.local as AUTHORITY_SECRET_KEY. Never commit it.");
  console.log("Devnet SOL for fees: https://faucet.solana.com");
  process.exit(0);
}

const days = Number(args.find((a) => a.startsWith("--days="))?.split("=")[1] ?? 14);
const secret = process.env.PUZZLE_SECRET ?? "";
const authoritySecret = process.env.AUTHORITY_SECRET_KEY ?? "";
if (secret.length < 16) throw new Error("PUZZLE_SECRET is missing or too short");
if (!authoritySecret) throw new Error("AUTHORITY_SECRET_KEY is missing (run with --new-keypair first)");

const cluster = (process.env.NEXT_PUBLIC_SOLANA_CLUSTER || "devnet") as Cluster;
const connection = new Connection(process.env.NEXT_PUBLIC_SOLANA_RPC || clusterApiUrl(cluster), "confirmed");
const authority = Keypair.fromSecretKey(bs58.decode(authoritySecret));
const MEMO = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

const dataset = JSON.parse(readFileSync(join("data", "dataset.json"), "utf8")) as Dataset;
const byId = new Map(dataset.tokens.map((t) => [t.id, t]));
const pool = buildPuzzlePool(dataset.tokens);

const logFile = join("data", "commitments.json");
const log: Record<string, { signature: string; cluster: string; postedAt: string; hash: string }> = existsSync(logFile)
  ? JSON.parse(readFileSync(logFile, "utf8"))
  : {};

const first = dayNumber() + (args.includes("--include-today") ? 0 : 1);
console.log(`Authority ${authority.publicKey.toBase58()} on ${cluster}`);
for (let day = first; day < first + days; day++) {
  const ids = puzzleIds(secret, pool, day);
  if (!ids) {
    console.log(`Day ${day}: dataset has run out of tokens, stopping.`);
    break;
  }
  const answers = ids.map((id) => byId.get(id)!.outcome);
  const hash = commitmentHash(commitmentPreimage(day, ids, answers, daySalt(secret, day)));
  if (log[day]?.hash === hash) {
    console.log(`Day ${day}: already committed (${log[day].signature.slice(0, 16)}…)`);
    continue;
  }
  const tx = new Transaction().add(
    new TransactionInstruction({
      programId: new PublicKey(MEMO),
      keys: [{ pubkey: authority.publicKey, isSigner: true, isWritable: false }],
      data: Buffer.from(commitmentMemo(day, hash)),
    }),
  );
  const signature = await sendAndConfirmTransaction(connection, tx, [authority]);
  log[day] = { signature, cluster, postedAt: new Date().toISOString(), hash };
  writeFileSync(logFile, JSON.stringify(log, null, 2));
  console.log(`Day ${day}: committed ${hash.slice(0, 16)}… in ${signature}`);
  await new Promise((r) => setTimeout(r, 3000)); // stay under public RPC rate limits
}
