"use client";

// Teach a course: the question, two to four key ideas, the deposit, the reward and the seats. Opening it holds
// reward × seats of the sponsor's credit, so every pass is paid.

import * as React from "react";
import { useRouter } from "next/navigation";

import { PageHead } from "@/components/board";
import { Button } from "@/components/button";
import { CreditBox, useCredit } from "@/components/credit-box";
import { SignState, TxWells } from "@/components/tx-wells";
import { useTx } from "@/components/use-tx";
import { useWallet } from "@/components/wallet";
import { EXAMPLES } from "@/lib/samples";
import { gen, parseGen } from "@/lib/format";
import { checkIdeas, QUESTION_MAX, QUESTION_MIN, textProblem, TITLE_MAX, TITLE_MIN } from "@/lib/rules";

const GEN = 10n ** 18n;
const DAYS = [1, 3, 7, 14, 30];

export function TeachView() {
  const w = useWallet();
  const router = useRouter();
  const credit = useCredit(w.address);
  const [title, setTitle] = React.useState("");
  const [question, setQuestion] = React.useState("");
  const [ideas, setIdeas] = React.useState("");
  const [deposit, setDeposit] = React.useState("0.1");
  const [reward, setReward] = React.useState("0.05");
  const [seats, setSeats] = React.useState("10");
  const [days, setDays] = React.useState(7);
  const tx = useTx((s) => {
    const id = s.result && typeof s.result === "object" ? String((s.result as Record<string, unknown>).course ?? "") : "";
    if (/^C\d+$/.test(id)) router.push(`/course/${id}`);
  });

  const lines = ideas.split("\n").map((l) => l.trim()).filter(Boolean);
  const dep = parseGen(deposit);
  const rew = parseGen(reward);
  const n = Number(seats);
  const hold = rew !== null && Number.isInteger(n) && n > 0 ? rew * BigInt(n) : null;
  const problem =
    textProblem(title, TITLE_MIN, TITLE_MAX, "The title") ||
    textProblem(question, QUESTION_MIN, QUESTION_MAX, "The question") ||
    checkIdeas(lines) ||
    (dep === null || dep < GEN / 100n || dep > 10n * GEN ? "The deposit is 0.01 to 10 GEN" : "") ||
    (rew === null || rew > 10n * GEN ? "The reward is 0 to 10 GEN" : "") ||
    (!Number.isInteger(n) || n < 1 || n > 500 ? "Seats are 1 to 500" : "") ||
    (hold !== null && credit.data !== null && credit.data < hold ? `Your credit must hold ${gen(hold)} for the rewards; add credit first` : "");

  return (
    <div>
      <PageHead title="Teach a course" kicker="the sponsor's side">
        Write a question and the two to four ideas a good answer must cover. Opening the course holds the reward for every seat from your credit, so a learner who passes is always paid. Untaken rewards come back when you close it after it ends.
      </PageHead>
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (problem || dep === null || rew === null) return;
            void tx.start({ fn: "open_course", args: [title.trim(), question.trim(), lines.join(" | "), dep, rew, n, days * 86400], label: `Open “${title.trim()}”` });
          }}
        >
          <div>
            <p className="form-label">Start from an example</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {EXAMPLES.map((x) => (
                <Button
                  key={x.label}
                  size="sm"
                  variant="plain"
                  onClick={() => {
                    setTitle(x.title);
                    setQuestion(x.question);
                    setIdeas(x.ideas.join("\n"));
                  }}
                >
                  <span dir="auto">{x.label}</span>
                </Button>
              ))}
            </div>
          </div>
          <label className="grid gap-1">
            <span className="form-label">Title</span>
            <input dir="auto" className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Why the sky is blue" maxLength={TITLE_MAX} />
          </label>
          <label className="grid gap-1">
            <span className="form-label">The question learners explain</span>
            <input dir="auto" className="field" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="In your own words: why is the daytime sky blue?" maxLength={QUESTION_MAX} />
          </label>
          <label className="grid gap-1">
            <span className="form-label">Key ideas, one per line (2 to 4)</span>
            <textarea dir="auto" rows={5} className="field" value={ideas} onChange={(e) => setIdeas(e.target.value)} placeholder={"Sunlight contains every colour\nAir molecules scatter short wavelengths much more than long ones\nSo scattered blue light reaches our eyes from every direction"} />
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="grid gap-1">
              <span className="form-label">Deposit a seat (GEN)</span>
              <input className="field mono" inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} />
            </label>
            <label className="grid gap-1">
              <span className="form-label">Reward a pass (GEN)</span>
              <input className="field mono" inputMode="decimal" value={reward} onChange={(e) => setReward(e.target.value)} />
            </label>
            <label className="grid gap-1">
              <span className="form-label">Seats</span>
              <input className="field mono" inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value)} />
            </label>
          </div>
          <fieldset>
            <legend className="form-label">Runs for</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {DAYS.map((d) => (
                <Button key={d} size="sm" variant={d === days ? "black" : "plain"} onClick={() => setDays(d)}>
                  {d} day{d > 1 ? "s" : ""}
                </Button>
              ))}
            </div>
          </fieldset>
          <p className={problem ? "chalk-pink" : "hand chalk-green text-[17px]"}>{problem || `Ready. Opening holds ${hold !== null ? gen(hold) : "…"} of your credit for the rewards.`}</p>
          <div>
            <Button type="submit" disabled={!!problem || tx.signing || !w.onStudio || !w.address}>
              Open the course
            </Button>
          </div>
          <SignState signing={tx.signing} error={tx.error} />
          {tx.hash && tx.call && <TxWells hash={tx.hash} label={tx.call.label} kind="plain" onDone={tx.onDone} />}
        </form>
        <div>
          <CreditBox suggest={hold !== null ? gen(hold).replace(/ GEN$/, "") : "1"} compact />
          <p className="hand mt-4 text-[17px] text-ink-3">
            Write ideas a learner could say in other words. Each one is checked on its own; an idea that only one exact phrase satisfies will fail honest learners.
          </p>
        </div>
      </div>
    </div>
  );
}
