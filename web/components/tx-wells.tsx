"use client";

// One transaction while it goes through, as a row of chalk circles: sent, propose, commit, reveal, accept,
// final, each filled in as the network reaches it, then the validators' votes. The box above says
// what is happening, how long, whether to act, whether to leave and where the money is. Done means FINALIZED
// with an execution result (Studio v0.123 records both), or cancelled, or undetermined. A finalized round whose
// validators split stores nothing, and the plate says so.

import * as React from "react";

import { GuideBox } from "@/components/board";
import { IconExternal } from "@/components/icons";
import { useWallet } from "@/components/wallet";
import { failureOf, invalidateReads, txStatus, txUrl } from "@/lib/chain";
import { cx } from "@/lib/cx";
import { sendingGuide, type SendKind } from "@/lib/guide";
import { STAGES, isDone, type DecodedTx } from "@/lib/rpc";

const WORD: Record<string, string> = { PENDING: "Sent", PROPOSING: "Propose", COMMITTING: "Commit", REVEALING: "Reveal", ACCEPTED: "Accept", FINALIZED: "Final" };

export function useTxStatus(hash: string | null): DecodedTx | null {
  const [latest, setLatest] = React.useState<{ hash: string; s: DecodedTx } | null>(null);
  React.useEffect(() => {
    if (!hash) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const s = await txStatus(hash);
        if (stopped) return;
        setLatest({ hash, s });
        if (isDone(s)) return;
      } catch {
        /* a dropped poll is not a failed transaction */
      }
      if (!stopped) timer = setTimeout(tick, 3000);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [hash]);
  return latest && latest.hash === hash ? latest.s : null;
}

export function TxWells({ hash, label, kind, stake, onDone, success }: { hash: string; label: string; kind: SendKind; stake?: string; onDone?: (s: DecodedTx) => void; success?: (s: DecodedTx) => React.ReactNode }) {
  const status = useTxStatus(hash);
  const wallet = useWallet();
  const doneFor = React.useRef<string | null>(null);
  const onDoneRef = React.useRef(onDone);
  const watchRef = React.useRef(wallet.watchBalance);
  React.useEffect(() => {
    onDoneRef.current = onDone;
    watchRef.current = wallet.watchBalance;
  });
  const done = status ? isDone(status) : false;
  React.useEffect(() => {
    if (!status || !isDone(status) || doneFor.current === hash) return;
    doneFor.current = hash;
    invalidateReads();
    watchRef.current();
    onDoneRef.current?.(status);
  }, [status, hash]);

  const stage = status ? STAGES.indexOf(status.status) : -1;
  const split = !!status?.undetermined;
  const failure = done ? failureOf(status) : "";
  const v = status?.votes ?? { agree: 0, disagree: 0, idle: 0 };
  const total = v.agree + v.disagree + v.idle;

  return (
    <div className="slip mt-4 px-4 pt-4 pb-4" data-tx={hash}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="head text-[18px]">{label}</p>
        <a href={txUrl(hash)} target="_blank" rel="noreferrer" className="mono link inline-flex items-center gap-1 text-[12px] break-all">
          explorer {hash.slice(0, 10)}…{hash.slice(-6)} <IconExternal size={12} />
        </a>
      </div>
      <ol className="mt-3 grid grid-cols-6 gap-1" aria-label="Consensus stages">
        {STAGES.map((s, i) => {
          const reached = split ? i < 4 : done && !failure ? true : done ? i <= Math.max(stage, 0) : i <= stage;
          const now = !done && i === stage + 1;
          return (
            <li key={s} className="flex flex-col items-center gap-1">
              <span className={cx("well", reached && (split || (done && failure && i === 5) ? "well-warn" : "well-on"), now && "well-now")} aria-hidden="true" />
              <span className={cx("head text-[10.5px] font-bold uppercase sm:text-[11.5px]", reached ? "text-ink" : "text-ink-3")}>{WORD[s]}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
        <span className="form-label">Validators</span>
        <span className="flex gap-1" aria-hidden="true">
          {Array.from({ length: Math.max(5, total) }, (_, i) => (
            <span key={i} className={cx("vote", i < v.agree ? "vote-agree" : i < v.agree + v.disagree ? "vote-disagree" : total ? "vote-idle" : "")} />
          ))}
        </span>
        <span>{total ? `${v.agree} agree · ${v.disagree} disagree · ${v.idle} idle` : "waiting for votes"}</span>
      </div>
      {!done && <GuideBox className="mt-4" guide={sendingGuide(kind, stake)} title="While it goes through" />}
      {done && failure && (
        <p className="mt-3 border-l-4 border-no pl-3 text-[15px]" role="alert">
          <strong>Not done.</strong> {failure}
        </p>
      )}
      {done && !failure && status && success && <div className="mt-3 border-l-4 border-ok pl-3 text-[15px]">{success(status)}</div>}
    </div>
  );
}

/** The wallet prompt and a refusal before anything was sent, shown where the visitor signs. */
export function SignState({ signing, error }: { signing: boolean; error: string }) {
  if (signing) return <GuideBox className="mt-4" guide={sendingGuide("wallet")} title="Waiting for your wallet" />;
  if (error)
    return (
      <p className="mt-3 border-l-4 border-no pl-3 text-[15px]" role="alert">
        {error}
      </p>
    );
  return null;
}
