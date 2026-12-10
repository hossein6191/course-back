"use client";

// The visitor's credit in Course Back: what deposit() added and passes paid in, less what seats hold.
// Every deposit, reward pool and appeal stake comes out of it; only withdraw() pays it out.

import * as React from "react";

import { Button } from "@/components/button";
import { useAfterTx, useRead } from "@/components/hooks";
import { SignState, TxWells } from "@/components/tx-wells";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { readCredit } from "@/lib/chain";
import { FEE_NOTE } from "@/lib/fees";
import { gen, parseGen } from "@/lib/format";

export function useCredit(address: string) {
  const r = useRead(() => readCredit(address, { fresh: true }), [address], { enabled: !!address });
  useAfterTx(r.refresh);
  return r;
}

export function CreditBox({ suggest = "1.5", compact }: { suggest?: string; compact?: boolean }) {
  const w = useWallet();
  const credit = useCredit(w.address);
  const tx = useTx(() => void credit.refresh());
  const [amount, setAmount] = React.useState(suggest);
  const value = parseGen(amount);
  if (!w.address)
    return (
      <div className="slip px-4 py-3 text-[15px]">
        <div className="form-label">Your credit in Course Back</div>
        <p className="mt-1">Connect a wallet to see your credit. Studio test GEN is free: the wallet menu has a faucet.</p>
      </div>
    );
  const have = credit.data ?? 0n;
  const busy = tx.signing || (!!tx.hash && !tx.final);
  return (
    <div className="slip px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="form-label">Your credit in Course Back</div>
        <div className="mono text-[20px] font-medium">{credit.data === null ? (credit.error ? "unreadable" : "…") : gen(have)}</div>
      </div>
      {!compact && (
        <p className="mt-1 text-[14px] text-ink-2">
          Seat deposits, course rewards and appeal stakes come out of this credit; passes pay into it. Wallet balance: <span className="mono">{gen(w.balanceAtto)}</span>.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex min-w-[9rem] flex-1 flex-col">
          <span className="form-label">Deposit (GEN)</span>
          <input className="field mono" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={!value} />
        </label>
        <Button size="sm" disabled={!value || busy || !w.onStudio} onClick={() => value && void tx.start({ fn: "deposit", args: [], value, label: `Deposit ${gen(value)}` })}>
          Deposit
        </Button>
        <Button size="sm" variant="black" disabled={have <= 0n || busy || !w.onStudio} onClick={() => void tx.start({ fn: "withdraw", args: [], label: `Withdraw ${gen(have)}` })}>
          Withdraw all
        </Button>
      </div>
      <p className="hand mt-2 text-[15px]">{FEE_NOTE}</p>
      <SignState signing={tx.signing} error={tx.error} />
      {tx.hash && tx.call && <TxWells hash={tx.hash} label={tx.call.label} kind="plain" onDone={tx.onDone} success={() => <>Done. Your credit now reads {credit.data !== null ? gen(credit.data) : "…"}.</>} />}
    </div>
  );
}
