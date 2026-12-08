import { clusterApiUrl, PublicKey, type Cluster } from "@solana/web3.js";

export const CLUSTER = (process.env.NEXT_PUBLIC_SOLANA_CLUSTER || "devnet") as Cluster;
export const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC || clusterApiUrl(CLUSTER);
export const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

export function explorerTx(signature: string): string {
  const q = CLUSTER === "mainnet-beta" ? "" : `?cluster=${CLUSTER}`;
  return `https://explorer.solana.com/tx/${signature}${q}`;
}

/** Memo a player signs to lock their guesses before the reveal. */
export function lockMemo(day: number, guesses: string[]): string {
  return `rugdle:v1:lock:${day}:${guesses.join(",")}`;
}
