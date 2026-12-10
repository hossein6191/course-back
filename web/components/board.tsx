"use client";

// The pieces chalked onto the board: a lesson heading, the five-answer box every waiting moment shows, the
// "could not reach the network" note, a labelled line, a status badge and a key idea's mark.

import * as React from "react";

import { Button } from "@/components/button";
import { cx } from "@/lib/cx";
import type { Guide } from "@/lib/guide";

export function PageHead({ title, kicker, children }: { title: React.ReactNode; kicker?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-7">
      {kicker && <p className="hand chalk-yellow text-[18px]">{kicker}</p>}
      <h1 className="chalk text-[34px] sm:text-[44px]">{title}</h1>
      {children && <div className="mt-2 max-w-[62ch] text-[16.5px] text-ink-2">{children}</div>}
    </header>
  );
}

const ROWS: { key: keyof Guide; label: string }[] = [
  { key: "now", label: "What is happening" },
  { key: "time", label: "How long" },
  { key: "need", label: "Do you need to act" },
  { key: "leave", label: "Can you leave" },
  { key: "money", label: "Where your money is" },
];

export function GuideBox({ guide, title = "On the board", className }: { guide: Guide; title?: string; className?: string }) {
  return (
    <section className={cx("slip erased px-4 py-3", className)} aria-label={title}>
      <p className="form-label">{title}</p>
      <dl className="mt-2 grid gap-x-4 gap-y-1.5 text-[15px] sm:grid-cols-[11rem_1fr]">
        {ROWS.map((r) => (
          <React.Fragment key={r.key}>
            <dt className="hand chalk-yellow text-[15.5px]">{r.label}</dt>
            <dd className="text-ink-2">{guide[r.key]}</dd>
          </React.Fragment>
        ))}
      </dl>
    </section>
  );
}

export function ReadNote({ loading, error, retry, what = "the contract" }: { loading: boolean; error: string; retry: () => void; what?: string }) {
  if (loading) return <p className="hand text-[18px] text-ink-3">Reading {what} from Studio…</p>;
  if (!error) return null;
  return (
    <div className="slip px-4 py-3" role="alert">
      <p className="chalk-pink">Could not reach the network to read {what}. This is not an empty answer: nothing was read.</p>
      <Button variant="plain" className="mt-2" onClick={retry}>
        Read again
      </Button>
    </div>
  );
}

export function Line({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 border-b border-dashed border-ink/15 py-1.5">
      <span className="form-label min-w-[9rem]">{label}</span>
      <span className={cx("min-w-0 break-words", mono && "mono")}>{children}</span>
    </div>
  );
}

const BADGE: Record<string, string> = {
  open: "chalk-green",
  running: "chalk-green",
  enrolled: "chalk-blue",
  pending: "chalk-yellow",
  passed: "chalk-green",
  pass: "chalk-green",
  failed: "chalk-pink",
  fail: "chalk-pink",
  lapsed: "text-ink-3",
  closed: "text-ink-3",
  ended: "chalk-yellow",
  unclear: "chalk-yellow",
};

export function Badge({ status, children }: { status: string; children?: React.ReactNode }) {
  return <span className={cx("badge", BADGE[status] ?? "text-ink-2")}>{children ?? status}</span>;
}

const MARK_WORD = { C: "covered", M: "missing", U: "unclear" } as const;
const MARK_SIGN = { C: "✓", M: "✗", U: "?" } as const;

export function Mark({ letter }: { letter: "C" | "M" | "U" }) {
  return (
    <span className={cx("mark", `mark-${letter}`)} role="img" aria-label={MARK_WORD[letter]} title={MARK_WORD[letter]}>
      {MARK_SIGN[letter]}
    </span>
  );
}

/** dir="auto" text: Persian lines read right to left in their own face, English left to right. */
export function Said({ children, className }: { children: string; className?: string }) {
  return (
    <p dir="auto" className={cx("whitespace-pre-wrap", className)}>
      {children}
    </p>
  );
}
