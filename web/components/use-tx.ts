"use client";

import * as React from "react";

import { write, type Call } from "@/lib/chain";
import { sentence } from "@/lib/format";
import type { DecodedTx } from "@/lib/rpc";

export type TxRun = {
  hash: string | null;
  call: Call | null;
  final: DecodedTx | null;
  /** an error thrown before anything was sent (the wallet refused, wrong chain, no fee quote) */
  error: string;
  /** the wallet is asking */
  signing: boolean;
  start: (call: Call) => Promise<string | null>;
  /** follow a hash another signer sent (the demo lab) */
  track: (hash: string, call: Call) => void;
  onDone: (s: DecodedTx) => void;
  reset: () => void;
};

/** One write at a time. The previous run leaves the screen the moment a new one starts. */
export function useTx(onFinal?: (s: DecodedTx, hash: string, call: Call) => void): TxRun {
  const [hash, setHash] = React.useState<string | null>(null);
  const [call, setCall] = React.useState<Call | null>(null);
  const [final, setFinal] = React.useState<DecodedTx | null>(null);
  const [error, setError] = React.useState("");
  const [signing, setSigning] = React.useState(false);
  const running = React.useRef<{ hash: string; call: Call } | null>(null);
  const cb = React.useRef(onFinal);
  React.useEffect(() => {
    cb.current = onFinal;
  });
  const reset = React.useCallback(() => {
    running.current = null;
    setHash(null);
    setCall(null);
    setFinal(null);
    setError("");
    setSigning(false);
  }, []);
  const track = React.useCallback(
    (h: string, c: Call) => {
      reset();
      running.current = { hash: h, call: c };
      setHash(h);
      setCall(c);
    },
    [reset],
  );
  const start = React.useCallback(
    async (c: Call) => {
      reset();
      setCall(c);
      setSigning(true);
      try {
        const h = await write(c);
        running.current = { hash: h, call: c };
        setHash(h);
        return h;
      } catch (e) {
        setError(cleanWalletError(e instanceof Error ? e.message : String(e)));
        return null;
      } finally {
        setSigning(false);
      }
    },
    [reset],
  );
  const onDone = React.useCallback((s: DecodedTx) => {
    setFinal(s);
    const r = running.current;
    if (r) cb.current?.(s, r.hash, r.call);
  }, []);
  return { hash, call, final, error, signing, start, track, onDone, reset };
}

/** Wallet errors are long JSON; keep the sentence a person can act on. */
export function cleanWalletError(msg: string): string {
  if (!msg) return "The wallet returned an error.";
  if (/user rejected|user denied|rejected the request/i.test(msg)) return "You cancelled the signature in the wallet. Nothing was sent.";
  if (/insufficient funds/i.test(msg)) return "Not enough test GEN for this and its fee deposit. The wallet menu gives 10 test GEN.";
  const m = msg.match(/\[(?:EXPECTED|EXTERNAL|TRANSIENT|LLM_ERROR)\]\s*([^"}\n]+)/);
  if (m) return sentence(m[1]);
  return msg.length > 220 ? msg.slice(0, 220) + "…" : msg;
}
