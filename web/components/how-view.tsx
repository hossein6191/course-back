// How an explanation is marked, step by step, from contracts/course_back.py.

import Link from "next/link";

import { Mark, PageHead } from "@/components/board";
import { REPO_URL } from "@/lib/config";

const STEPS: [string, string][] = [
  ["Two checks in code, before any model", "An explanation that contains a key idea word for word is refused, and so is one that reads the same (case and spacing aside) as an explanation this course already read. A refusal moves no deposit and spends no attempt; only the small network fee is used."],
  ["Every validator reads it twice", "Each validator asks, for every key idea, whether the text covers it, once with the question first and once with the explanation first and the ideas in reverse order. It also asks whether the text contradicts any idea. An idea counts as covered only when both orders say so."],
  ["One letter per idea", "The answers become a mask like CCC-N: C covered, M missing, U the orders disagreed; then Y, N or U for a contradiction. Validators must produce the same mask, letter for letter, or the round goes to new validators."],
  ["Code turns the mask into a result", "Every C and N: pass. Any M or a Y: fail. Anything unclear: nothing moves and no failed reading is counted."],
  ["One appeal each way", "For ten minutes the side that lost may appeal once with a one-line reason, staking a quarter of the deposit. The reading runs again with the reason shown as one side's argument. If the result is better for the appellant it replaces the first and the stake comes back; otherwise the stake goes to the other side."],
  ["The money", "A pass pays the deposit and the reward to the learner's credit. Three failed readings, or a course that ends first, send them to the sponsor. Rewards for seats nobody took go back when the sponsor closes the course."],
];

export function HowView() {
  return (
    <div>
      <PageHead title="How an explanation is marked" kicker="the rules, as the contract runs them" />
      <ol className="grid gap-5">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="grid gap-1 sm:grid-cols-[3rem_1fr]">
            <span className="head chalk-yellow text-[34px] leading-none">{i + 1}</span>
            <div>
              <h2 className="chalk text-[23px]">{t}</h2>
              <p className="mt-1 max-w-[70ch] text-ink-2">{d}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="slip mt-8 flex flex-wrap items-center gap-4 px-4 py-3">
        <span className="flex items-center gap-2"><Mark letter="C" /> covered</span>
        <span className="flex items-center gap-2"><Mark letter="M" /> missing</span>
        <span className="flex items-center gap-2"><Mark letter="U" /> the two orders disagreed</span>
      </div>
      <p className="mt-6 text-ink-2">
        The model is never told which language to expect: a Persian explanation of an English course is read the same way. The full prompt is in the{" "}
        <a className="link" href={REPO_URL} target="_blank" rel="noreferrer">source</a>, and <Link className="link" href="/courses">every reading</Link> stays on the board.
      </p>
    </div>
  );
}
