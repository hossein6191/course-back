"use client";

// One course on the board: its question and key ideas, the visitor's seat, the explanation form, every reading
// with a chalk mark per key idea, and the moves the contract allows this visitor right now (settle, appeal,
// lapse, close). The sponsor sees every seat.

import * as React from "react";
import Link from "next/link";

import { Badge, GuideBox, Line, Mark, PageHead, ReadNote, Said } from "@/components/board";
import { Button } from "@/components/button";
import { CreditBox, useCredit } from "@/components/credit-box";
import { useAfterTx, useChainNow, usePoll, useRead } from "@/components/hooks";
import { SignState, TxWells } from "@/components/tx-wells";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { addressUrl, readAllSubmissions, readCourse, readSeatIn, readSeatsOf, type Call } from "@/lib/chain";
import { checkExplanation, checkReason, EXPLANATION_MAX, EXPLANATION_MIN, REASON_MAX } from "@/lib/rules";
import { gen, short, span } from "@/lib/format";
import { seatGuide } from "@/lib/guide";
import { isDemoLesson, KINDS, REASONS, sampleFor } from "@/lib/samples";
import { LANGS } from "@/lib/demo-script";
import { readMask, type Course, type Seat, type Submission } from "@/lib/parse";

export function CourseView({ id }: { id: string }) {
  const w = useWallet();
  const me = w.address.toLowerCase();
  const now = useChainNow();
  const course = useRead(() => readCourse(id, { fresh: true }), [id]);
  const seat = useRead(() => (me ? readSeatIn(id, me, { fresh: true }) : Promise.resolve(null)), [id, me]);
  const subs = useRead(() => (seat.data ? readAllSubmissions(seat.data.id, { fresh: true }) : Promise.resolve([])), [seat.data?.id ?? ""]);
  const refresh = React.useCallback(async () => {
    await Promise.all([course.refresh(), seat.refresh()]);
    await subs.refresh();
  }, [course, seat, subs]);
  useAfterTx(refresh);
  usePoll(refresh, 20_000, seat.data?.status === "pending");
  const tx = useTx();

  const c = course.data;
  if (!c) return course.loading || course.error ? <ReadNote loading={course.loading} error={course.error} retry={course.retry} what={`course ${id}`} /> : <PageHead title="No such course" kicker={id} />;
  const sponsor = !!me && me === c.sponsor;
  const s = seat.data;
  const current = s && subs.data ? (subs.data.find((x) => x.id === s.current) ?? null) : null;
  const send = (call: Call) => void tx.start(call);

  return (
    <div>
      <PageHead
        kicker={
          <>
            course {c.id} · <Badge status={c.running ? "open" : c.status === "closed" ? "closed" : "ended"}>{c.running ? "taking learners" : c.status === "closed" ? "closed" : "ended"}</Badge>
          </>
        }
        title={<span dir="auto">{c.title}</span>}
      />
      <section className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div>
          <p className="form-label">The question</p>
          <Said className="chalk mt-1 text-[21px] leading-snug">{c.question}</Said>
          <p className="form-label mt-6">The key ideas an explanation must cover</p>
          <ol className="mt-2 grid gap-2">
            {c.ideas.map((idea, i) => (
              <li key={i} dir={/[\u0590-\u08ff]/.test(idea) ? "rtl" : "ltr"} className="flex gap-3">
                <span className="head chalk-yellow text-[22px] leading-none">{i + 1}.</span>
                <Said className="text-[16.5px]">{idea}</Said>
              </li>
            ))}
          </ol>
          <p className="hand mt-3 text-[16px] text-ink-3">Explain them in your own words, in any language. Copying an idea word for word is refused before anyone reads it.</p>
        </div>
        <div className="slip px-4 py-3">
          <Line label="Deposit a seat">{gen(c.deposit)}</Line>
          <Line label="Reward for a pass">{gen(c.reward)}</Line>
          <Line label="Seats">
            {c.seatsLeft} of {c.seats} free · {c.passed} passed
          </Line>
          <Line label={c.running ? "Ends in" : "Ended"}>{c.running ? span(c.closesAt - now) : new Date(c.closesAt * 1000).toUTCString().slice(5, 22) + " UTC"}</Line>
          <Line label="Sponsor" mono>
            <a className="link" href={addressUrl(c.sponsor)} target="_blank" rel="noreferrer">
              {short(c.sponsor)}
            </a>
            {sponsor && " (you)"}
          </Line>
          <Line label="Rewards held">{gen(c.pool)}</Line>
        </div>
      </section>

      <SignState signing={tx.signing} error={tx.error} />
      {tx.hash && tx.call && <TxWells hash={tx.hash} label={tx.call.label} kind={tx.call.judged ? "read" : "plain"} stake={tx.call.stake} onDone={tx.onDone} />}

      {sponsor ? (
        <SponsorDesk course={c} now={now} send={send} busy={tx.signing} />
      ) : (
        <LearnerDesk course={c} seat={s} subs={subs.data ?? []} current={current} me={me} now={now} send={send} busy={tx.signing} loading={seat.loading} />
      )}
    </div>
  );
}

// ---- the learner's side ----------------------------------------------------------------------------

function LearnerDesk({ course, seat, subs, current, me, now, send, busy, loading }: { course: Course; seat: Seat | null; subs: Submission[]; current: Submission | null; me: string; now: number; send: (c: Call) => void; busy: boolean; loading: boolean }) {
  const w = useWallet();
  const credit = useCredit(me);
  if (!me)
    return (
      <section className="mt-8">
        <h2 className="chalk text-[26px]">Take a seat</h2>
        <p className="mt-1 text-ink-2">Connect a wallet on GenLayer Studio to take a seat. Test GEN is free from the wallet menu.</p>
      </section>
    );
  if (loading) return <p className="hand mt-8 text-[18px] text-ink-3">Looking for your seat…</p>;
  if (!seat) {
    const enough = (credit.data ?? 0n) >= BigInt(course.deposit);
    return (
      <section className="mt-8 grid gap-5 lg:grid-cols-[1fr_1fr]">
        <div>
          <h2 className="chalk text-[26px]">Take a seat</h2>
          <p className="mt-1 text-ink-2">
            Taking a seat holds {gen(course.deposit)} of your credit. Cover every key idea and it comes back with {gen(course.reward)} more. Three failed readings, or no pass before the course ends, and it goes to the sponsor.
          </p>
          {!course.running && <p className="chalk-yellow mt-2">This course no longer takes learners.</p>}
          {course.running && course.seatsLeft === 0 && <p className="chalk-yellow mt-2">Every seat is taken.</p>}
          <Button className="mt-4" disabled={busy || !w.onStudio || !enough || !course.running || course.seatsLeft === 0} onClick={() => send({ fn: "enroll", args: [course.id], label: `Take a seat in ${course.id}` })}>
            Take a seat for {gen(course.deposit)}
          </Button>
          {!enough && <p className="hand mt-2 text-[16px] chalk-yellow">Add credit first: the seat is held from your credit, not your wallet.</p>}
        </div>
        <CreditBox suggest="0.5" compact />
      </section>
    );
  }
  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="chalk text-[26px]">Your seat {seat.id}</h2>
        <Badge status={seat.status} />
        <span className="text-ink-3">
          {seat.fails} of 3 failed readings · {seat.submissions} of 8 submissions
        </span>
      </div>
      <GuideBox className="mt-3" guide={seatGuide(course, seat, current, now, true)} />
      {seat.status === "enrolled" && course.running && <ExplainForm course={course} seat={seat} send={send} busy={busy} />}
      {seat.status === "enrolled" && !course.running && (
        <Button className="mt-4" variant="plain" disabled={busy} onClick={() => send({ fn: "lapse", args: [seat.id], label: `Lapse seat ${seat.id}` })}>
          Lapse this seat
        </Button>
      )}
      <Readings course={course} subs={subs} me={me} learner={seat.learner} now={now} send={send} busy={busy} />
    </section>
  );
}

function ExplainForm({ course, seat, send, busy }: { course: Course; seat: Seat; send: (c: Call) => void; busy: boolean }) {
  const w = useWallet();
  const [text, setText] = React.useState("");
  const problem = checkExplanation(text, course.ideas);
  return (
    <form
      className="mt-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!problem) send({ fn: "submit", args: [seat.id, text.trim()], label: `Explanation for ${seat.id}`, judged: true });
      }}
    >
      {isDemoLesson(course.ideas) && (
        <div className="slip mb-4 px-4 py-3">
          <p className="form-label">Not sure what to write? Start from one of these</p>
          <p className="mt-1 text-[14.5px] text-ink-3">Press one to fill the box, then edit it or hand it in as it is. Press again for another wording: the course never reads the same text twice. Either language works in either course.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {KINDS.map((k) => (
              <div key={k.key}>
                <div className="flex flex-wrap gap-2">
                  {LANGS.map((l) => (
                    <Button key={l} size="sm" variant="plain" onClick={() => setText(sampleFor(k.key, l))}>
                      <span dir={l === "fa" ? "rtl" : "ltr"}>{l === "fa" ? k.fa : k.en}</span>
                    </Button>
                  ))}
                </div>
                <p className="mt-1 text-[13.5px] text-ink-3">{k.expect}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      <label htmlFor="explain" className="form-label">
        Your explanation, in any language
      </label>
      <textarea
        id="explain"
        dir="auto"
        rows={8}
        className="field mt-1 text-[17px] leading-relaxed"
        placeholder="Write it the way you would tell a friend. English, فارسی, or any other language."
        value={text}
        maxLength={EXPLANATION_MAX + 200}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[14px]">
        <span className={problem && text ? "chalk-pink" : "text-ink-3"}>{text && problem ? problem : `${text.trim().length} characters · ${EXPLANATION_MIN} to ${EXPLANATION_MAX}, one paragraph is enough`}</span>
        <Button type="submit" disabled={busy || !!problem || !w.onStudio}>
          Hand it in
        </Button>
      </div>
    </form>
  );
}

// ---- readings ----------------------------------------------------------------------------------------

function Readings({ course, subs, me, learner, now, send, busy }: { course: Course; subs: Submission[]; me: string; learner: string; now: number; send: (c: Call) => void; busy: boolean }) {
  if (!subs.length) return null;
  return (
    <div className="mt-8">
      <h3 className="chalk text-[22px]">Readings</h3>
      <div className="mt-3 grid gap-4">
        {[...subs].reverse().map((s) => (
          <Reading key={s.id} course={course} sub={s} me={me} learner={learner} now={now} send={send} busy={busy} />
        ))}
      </div>
    </div>
  );
}

const OUTCOME_LINE = {
  pass: "Every key idea covered, nothing contradicted.",
  fail: "A key idea is missing in both readings, or the text contradicts one.",
  unclear: "The two readings did not agree. Nothing moved and no failed reading was counted.",
};

function Reading({ course, sub, me, learner, now, send, busy }: { course: Course; sub: Submission; me: string; learner: string; now: number; send: (c: Call) => void; busy: boolean }) {
  const mask = readMask(sub.mask, course.ideas.length);
  const final = sub.final || sub.outcome;
  const pending = sub.state === "pending";
  const open = pending && now < sub.appealEnd;
  const side = sub.outcome === "pass" ? course.sponsor : learner;
  const mayAppeal = open && me === side;
  const maySettle = pending && (!open || me === side);
  const [reason, setReason] = React.useState("");
  const [appealing, setAppealing] = React.useState(false);
  const stake = (BigInt(course.deposit) / 4n).toString();
  const reasonProblem = checkReason(reason);
  return (
    <article className="slip px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="head text-[19px]">{sub.id}</span>
        <Badge status={final}>{final}</Badge>
        {sub.appealResult && <span className="hand chalk-yellow text-[16px]">appealed: {sub.appealResult}</span>}
        <span className="mono text-[12px] text-ink-3">mask {sub.mask}</span>
      </div>
      <Said className="mt-2 border-l-2 border-ink/25 pl-3 text-[15.5px] text-ink-2">{sub.text}</Said>
      {mask && (
        <ul className="mt-3 grid gap-1.5">
          {course.ideas.map((idea, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[15px]">
              <Mark letter={mask.ideas[i]} />
              <span dir="auto" className="pt-0.5">
                {idea}
              </span>
            </li>
          ))}
          <li className="flex items-start gap-2.5 text-[15px]">
            <Mark letter={mask.contra === "N" ? "C" : mask.contra === "Y" ? "M" : "U"} />
            <span className="pt-0.5">{mask.contra === "N" ? "Contradicts none of them" : mask.contra === "Y" ? "Contradicts a key idea" : "Whether it contradicts one is unclear"}</span>
          </li>
        </ul>
      )}
      <p className="hand mt-2 text-[16px]">{OUTCOME_LINE[sub.outcome]}</p>
      {sub.appealResult && (
        <p className="mt-1 text-[14.5px] text-ink-3">
          Appeal by {short(sub.appellant)}: “<span dir="auto">{sub.reason}</span>”. Read again as {sub.appealOutcome} ({sub.appealMask}); the stake of {gen(sub.stake)} went to {short(sub.stakeTo)}.
        </p>
      )}
      {pending && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[14.5px] text-ink-3">{open ? `Appeal window: ${span(sub.appealEnd - now)} left. ` : "The appeal window has closed. "}</span>
          {maySettle && (
            <Button size="sm" variant={sub.outcome === "pass" ? "green" : "plain"} disabled={busy} onClick={() => send({ fn: "settle", args: [sub.id], label: `Settle ${sub.id}` })}>
              {open ? (sub.outcome === "pass" ? "Accept the pass now" : "Accept and try again") : "Settle it"}
            </Button>
          )}
          {mayAppeal && !appealing && (
            <Button size="sm" variant="red" disabled={busy} onClick={() => setAppealing(true)}>
              Appeal ({gen(stake)} at stake)
            </Button>
          )}
        </div>
      )}
      {appealing && mayAppeal && (
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!reasonProblem) send({ fn: "appeal", args: [sub.id, reason.trim()], label: `Appeal ${sub.id}`, judged: true, stake });
          }}
        >
          <p className="text-[14px] text-ink-3">Use one of these only if it is true of this text, or write your own:</p>
          <div className="mt-1 mb-3 grid justify-items-start gap-1.5">
            {REASONS[me === learner ? "learner" : "sponsor"].map((x) => (
              <button key={x} type="button" className="link text-left text-[14.5px]" onClick={() => setReason(x)}>
                {x}
              </button>
            ))}
          </div>
          <label className="form-label" htmlFor={`why-${sub.id}`}>
            Why the reading is wrong, in one line
          </label>
          <input id={`why-${sub.id}`} dir="auto" className="field mt-1" value={reason} maxLength={REASON_MAX} onChange={(e) => setReason(e.target.value)} />
          <p className="mt-1 text-[14px] text-ink-3">
            Both readings run again with your reason shown as one side&apos;s argument. A result better for you replaces this one and your stake comes back; otherwise the stake goes to the other side.
          </p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="red" type="submit" disabled={busy || !!reasonProblem}>
              Send the appeal
            </Button>
            <Button size="sm" variant="plain" onClick={() => setAppealing(false)}>
              Not now
            </Button>
          </div>
        </form>
      )}
    </article>
  );
}

// ---- the sponsor's side ------------------------------------------------------------------------------

function SponsorDesk({ course, now, send, busy }: { course: Course; now: number; send: (c: Call) => void; busy: boolean }) {
  const seats = useRead(() => readSeatsOf(course.id, 0, 20, { fresh: true }), [course.id]);
  useAfterTx(seats.refresh);
  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="chalk text-[26px]">Your course&apos;s seats</h2>
        {course.closable && (
          <Button size="sm" variant="black" disabled={busy} onClick={() => send({ fn: "close_course", args: [course.id], label: `Close ${course.id}` })}>
            Close it: untaken rewards back to you
          </Button>
        )}
      </div>
      <p className="mt-1 text-ink-2">You may appeal a pass inside its window, or accept it early. Seats still unfinished when the course ends can be lapsed: their deposit and reward come to you.</p>
      <ReadNote loading={seats.loading} error={seats.error} retry={seats.retry} what="the seats" />
      {seats.data && !seats.data.rows.length && <p className="hand mt-3 text-[18px] text-ink-3">No one has taken a seat yet.</p>}
      <div className="mt-4 grid gap-6">
        {seats.data?.rows.map((s) => (
          <SponsorSeat key={s.id} course={course} seat={s} now={now} send={send} busy={busy} />
        ))}
      </div>
    </section>
  );
}

function SponsorSeat({ course, seat, now, send, busy }: { course: Course; seat: Seat; now: number; send: (c: Call) => void; busy: boolean }) {
  const w = useWallet();
  const subs = useRead(() => readAllSubmissions(seat.id, { fresh: true }), [seat.id, seat.submissions, seat.status]);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="head text-[20px]">{seat.id}</span>
        <Badge status={seat.status} />
        <span className="mono text-[12.5px] text-ink-3">{short(seat.learner)}</span>
        {seat.status === "enrolled" && !course.running && (
          <Button size="sm" variant="plain" disabled={busy} onClick={() => send({ fn: "lapse", args: [seat.id], label: `Lapse seat ${seat.id}` })}>
            Lapse it
          </Button>
        )}
      </div>
      <Readings course={course} subs={subs.data ?? []} me={w.address.toLowerCase()} learner={seat.learner} now={now} send={send} busy={busy} />
    </div>
  );
}

export function CourseCard({ c, now, tag }: { c: Course; now: number; tag?: string }) {
  return (
    <Link href={`/course/${c.id}`} className="slip block px-4 py-3 text-ink no-underline transition hover:bg-black/10">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mono text-[12px] text-ink-3">{c.id}</span>
        {tag && <span className="hand chalk-yellow text-[15px]">{tag}</span>}
        <Badge status={c.running ? "open" : c.status === "closed" ? "closed" : "ended"}>{c.running ? `${c.seatsLeft} seats free` : c.status === "closed" ? "closed" : "ended"}</Badge>
      </div>
      <p dir="auto" className="head chalk mt-1 text-[21px] leading-tight">
        {c.title}
      </p>
      <p dir="auto" className="mt-1 line-clamp-2 text-[15px] text-ink-2">
        {c.question}
      </p>
      <p className="mt-2 text-[14px] text-ink-3">
        {gen(c.deposit)} deposit · {gen(c.reward)} reward · {c.ideas.length} key ideas{c.running && now ? ` · ends in ${span(c.closesAt - now)}` : ""}
      </p>
    </Link>
  );
}
