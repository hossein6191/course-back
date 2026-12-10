"use client";

// All courses, newest first, and My desk: the visitor's credit, their seats and the courses they sponsor.

import * as React from "react";
import Link from "next/link";

import { Badge, PageHead, ReadNote } from "@/components/board";
import { Button } from "@/components/button";
import { CourseCard } from "@/components/course-view";
import { CreditBox } from "@/components/credit-box";
import { useAfterTx, useChainNow, useRead } from "@/components/hooks";
import { useWallet } from "@/components/wallet";
import { newest, PAGE, readCourses, readCoursesOf, readSeatsBy } from "@/lib/chain";

export function CoursesView() {
  const now = useChainNow();
  const [shown, setShown] = React.useState(PAGE);
  const head = useRead(() => readCourses(0, 1, { fresh: true }), []);
  const total = head.data?.total ?? 0;
  const start = Math.max(0, total - shown);
  const list = useRead(() => (total ? readCourses(start, Math.min(PAGE, total - start), { fresh: true }) : Promise.resolve(null)), [total, start]);
  const rows = [...(list.data?.rows ?? [])].reverse();
  return (
    <div>
      <PageHead title="All courses" kicker={total ? `${total} on the board` : undefined}>
        Every course anyone has opened, newest first. Each one holds the reward for every seat before the first learner arrives.
      </PageHead>
      <ReadNote loading={head.loading || list.loading} error={head.error || list.error} retry={() => (head.error ? head.retry() : list.retry())} what="the courses" />
      {head.data && !total && <p className="hand text-[19px]">The board is empty. <Link className="link" href="/teach">Teach the first course</Link>.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {rows.map((c) => (
          <CourseCard key={c.id} c={c} now={now} />
        ))}
      </div>
      {start > 0 && (
        <Button variant="plain" className="mt-5" onClick={() => setShown((n) => n + PAGE)}>
          Older courses
        </Button>
      )}
    </div>
  );
}

export function DeskView() {
  const w = useWallet();
  const me = w.address.toLowerCase();
  const now = useChainNow();
  const seats = useRead(() => newest((o, l) => readSeatsBy(me, o, l, { fresh: true })), [me], { enabled: !!me });
  const mine = useRead(() => newest((o, l) => readCoursesOf(me, o, l, { fresh: true })), [me], { enabled: !!me });
  useAfterTx(seats.refresh);
  return (
    <div>
      <PageHead title="My desk" kicker="your seats, your courses, your credit" />
      <CreditBox />
      {!me ? null : (
        <>
          <section className="mt-8">
            <h2 className="chalk text-[26px]">Seats I took</h2>
            <ReadNote loading={seats.loading} error={seats.error} retry={seats.retry} what="your seats" />
            {seats.data && !seats.data.rows.length && <p className="hand mt-2 text-[18px] text-ink-3">No seats yet. The demo courses on the front page are open to anyone.</p>}
            <ul className="mt-3 grid gap-2">
              {[...(seats.data?.rows ?? [])].reverse().map((s) => (
                <li key={s.id}>
                  <Link href={`/course/${s.course}`} className="slip flex flex-wrap items-center gap-3 px-4 py-2 text-ink no-underline hover:bg-black/10">
                    <span className="head text-[19px]">{s.id}</span>
                    <span className="text-ink-3">in {s.course}</span>
                    <Badge status={s.status} />
                    <span className="text-[14px] text-ink-3">
                      {s.fails} failed · {s.submissions} handed in
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section className="mt-8">
            <h2 className="chalk text-[26px]">Courses I sponsor</h2>
            <ReadNote loading={mine.loading} error={mine.error} retry={mine.retry} what="your courses" />
            {mine.data && !mine.data.rows.length && (
              <p className="hand mt-2 text-[18px] text-ink-3">
                None yet. <Link className="link" href="/teach">Teach a course</Link>.
              </p>
            )}
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {[...(mine.data?.rows ?? [])].reverse().map((c) => (
                <CourseCard key={c.id} c={c} now={now} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
