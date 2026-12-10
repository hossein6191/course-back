"use client";

// Today's lesson: what Course Back is in three chalk lines, the two demo courses (English and Persian) that
// anyone can take a seat in, and the board's running totals.

import * as React from "react";
import Link from "next/link";

import { GuideBox, PageHead, ReadNote } from "@/components/board";
import { Button } from "@/components/button";
import { CourseCard } from "@/components/course-view";
import { useAfterTx, useChainNow, useRead } from "@/components/hooks";
import { readCourse, readStats } from "@/lib/chain";
import { SITE_LINE } from "@/lib/config";
import { openDemo, readDemoStatus } from "@/lib/demo-client";
import { LANGS } from "@/lib/demo-script";
import { gen } from "@/lib/format";
import { demoOpenGuide } from "@/lib/guide";

const STEPS = [
  ["Take a seat", "Your deposit is held for the seat. The sponsor's reward for it is already held too."],
  ["Explain it", "In your own words and any language. Copying a key idea word for word is refused."],
  ["Get it back", "Cover every key idea: deposit plus reward to your credit. Three misses: they go to the sponsor."],
];

export function HomeView() {
  const now = useChainNow();
  const status = useRead(() => readDemoStatus(), []);
  const ids = LANGS.map((l) => status.data?.demos[l] ?? "");
  const demos = useRead(async () => Promise.all(ids.map((id) => (id ? readCourse(id, { fresh: true }) : Promise.resolve(null)))), [ids.join(",")]);
  const stats = useRead(() => readStats({ fresh: true }), []);
  useAfterTx(stats.refresh);
  const [opening, setOpening] = React.useState(false);
  const [note, setNote] = React.useState("");
  const missing = status.data?.online && LANGS.some((l) => !status.data?.demos[l]);

  async function open() {
    setOpening(true);
    setNote("");
    const a = await openDemo();
    setNote(a.ok ? a.note : a.reason);
    await Promise.all([status.refresh(), stats.refresh()]);
    setOpening(false);
  }

  return (
    <div>
      <PageHead kicker="Today's lesson" title={<>Explain it in your own words. <span className="chalk-yellow underline-chalk">Get your deposit back.</span></>}>
        {SITE_LINE}
      </PageHead>

      <ol className="grid gap-4 sm:grid-cols-3">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="slip erased px-4 py-3">
            <p className="head chalk text-[24px]">
              <span className="chalk-yellow">{i + 1}.</span> {t}
            </p>
            <p className="mt-1 text-[15px] text-ink-2">{d}</p>
          </li>
        ))}
      </ol>

      <section className="mt-10">
        <h2 className="chalk text-[28px]">Try it now: two demo courses</h2>
        <p className="mt-1 max-w-[62ch] text-ink-2">
          The site's own sponsor runs one course in English and the same lesson in Persian. Take a seat with free Studio test GEN, explain it in either language, and watch the validators mark each key idea.
        </p>
        <ReadNote loading={status.loading} error={status.error} retry={status.retry} what="the demo sponsor" />
        {status.data && !status.data.online && <p className="chalk-pink mt-3">The demo sponsor is offline: {status.data.reason}.</p>}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {demos.data?.map((c, i) => (c ? <CourseCard key={c.id} c={c} now={now} tag={LANGS[i] === "fa" ? "فارسی" : "English"} /> : null))}
        </div>
        {missing && (
          <div className="mt-4">
            <Button disabled={opening} onClick={() => void open()}>
              {opening ? "Opening a demo course…" : "Open the next demo course"}
            </Button>
            {opening && <GuideBox className="mt-3" guide={demoOpenGuide()} />}
          </div>
        )}
        {note && <p className="hand mt-2 text-[17px]">{note}</p>}
      </section>

      <section className="mt-10">
        <h2 className="chalk text-[28px]">On the board so far</h2>
        <ReadNote loading={stats.loading} error={stats.error} retry={stats.retry} what="the totals" />
        {stats.data && (
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["courses", stats.data.courses],
              ["seats taken", stats.data.seats],
              ["explanations read", stats.data.submissions],
              ["passed", stats.data.passed],
              ["failed readings", stats.data.failedAttempts],
              ["appeals", stats.data.appeals],
              ["overturned", stats.data.overturned],
              ["rewards paid", gen(stats.data.rewardsPaid)],
            ].map(([k, v]) => (
              <div key={String(k)} className="slip px-3 py-2">
                <dt className="form-label">{k}</dt>
                <dd className="head chalk text-[26px]">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-4">
          <Link className="link" href="/courses">
            Every course
          </Link>{" "}
          ·{" "}
          <Link className="link" href="/how">
            How an explanation is marked
          </Link>
        </p>
      </section>
    </div>
  );
}
