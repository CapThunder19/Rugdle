"use client";

import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { Transaction, TransactionInstruction } from "@solana/web3.js";
import type { Outcome } from "@/lib/features";
import { CLUSTER, MEMO_PROGRAM_ID, explorerTx, lockMemo } from "@/lib/solana-config";

type Props = {
  day: number;
  guesses: Outcome[];
  signature: string | null;
  onLocked: (signature: string) => void;
};

/** Signs a memo with the player's guesses so their score can be verified later. */
export function LockOnchain({ day, guesses, signature, onLocked }: Props) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const { setVisible } = useWalletModal();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (signature) {
    return (
      <a className="btn locked" href={explorerTx(signature)} target="_blank" rel="noreferrer">
        Locked on Solana ✓
      </a>
    );
  }

  if (!publicKey) {
    return (
      <button className="btn" onClick={() => setVisible(true)}>
        Connect wallet to lock
      </button>
    );
  }

  const lock = async () => {
    setBusy(true);
    setError(null);
    try {
      const ix = new TransactionInstruction({
        programId: MEMO_PROGRAM_ID,
        keys: [{ pubkey: publicKey, isSigner: true, isWritable: false }],
        data: new TextEncoder().encode(lockMemo(day, guesses)) as Buffer,
      });
      const tx = new Transaction().add(ix);
      const latest = await connection.getLatestBlockhash();
      tx.recentBlockhash = latest.blockhash;
      tx.feePayer = publicKey;
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction({ signature: sig, ...latest }, "confirmed");
      onLocked(sig);
    } catch (e) {
      const msg = (e as Error).message ?? "Transaction failed";
      setError(
        /insufficient|0x1|debit/i.test(msg) && CLUSTER === "devnet"
          ? "Your wallet needs a little devnet SOL for the fee (faucet.solana.com)."
          : msg,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="lock-wrap">
      <button className="btn" onClick={lock} disabled={busy}>
        {busy ? "Locking…" : "Lock guesses on Solana"}
      </button>
      {error && <span className="error small">{error}</span>}
    </span>
  );
}
