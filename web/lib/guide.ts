// Every waiting moment on the site answers the same five questions: what is happening and who it waits for,
// how long, whether you must do anything now, whether you can leave and where it will be, and where your
// money is. Pure: node runs it in tests/unit for every seat state.

import { gen, span } from "./format.ts";
import type { Course, Seat, Submission } from "./parse.ts";

export type Guide = { now: string; time: string; need: string; leave: string; money: string };
export type SendKind = "read" | "plain" | "wallet";

export const APPEAL_WINDOW = 600;
const LEAVE = "Yes. Everything is on chain: this course's page shows it whenever you come back, from any device.";

export function sendingGuide(kind: SendKind, stake = "0"): Guide {
  if (kind === "wallet")
    return {
      now: "Your wallet is asking you to sign. Nothing has been sent yet.",
      time: "Until you answer the wallet.",
      need: "Yes: approve or reject it in the wallet. It shows the fee deposit too.",
      leave: "Not yet. Leaving now cancels nothing because nothing was sent.",
      money: "Still in your wallet.",
    };
  if (kind === "read")
    return {
      now: "Every validator reads your explanation against the key ideas itself, twice: once with the question first and once with your text first and the ideas reversed. Then they compare the whole answer letter by letter.",
      time: "Usually 1 to 3 minutes. On a busy network it can take up to 10.",
      need: "Nothing. Do not send it again: the progress shows below.",
      leave: "Yes. The reading lands on this course's page whether or not this tab stays open.",
      money:
        BigInt(stake || "0") > 0n
          ? `Your appeal stake of ${gen(stake)} leaves your credit only if the second reading is no better for you. The fee deposit, about 0.1 GEN, comes back except the part used.`
          : "Your deposit stays held for your seat. A reading moves no money by itself; a pass pays out once its appeal window closes. The fee deposit, about 0.1 GEN, comes back except the part used.",
    };
  return {
    now: "The validators are processing the transaction. No model runs.",
    time: "About 30 to 60 seconds.",
    need: "Nothing. Do not send it again.",
    leave: "Yes. The result is on chain whether or not this tab stays open.",
    money: "The fee deposit, about 0.1 GEN, comes back except the part used.",
  };
}

/** What the visitor's seat is waiting for, in the five answers. */
export function seatGuide(course: Course, seat: Seat, current: Submission | null, now: number, mine: boolean): Guide {
  const dep = gen(course.deposit);
  const both = gen(BigInt(course.deposit) + BigInt(course.reward));
  if (seat.status === "enrolled") {
    return {
      now: course.running ? "The seat is yours and waits for your explanation." : "The course has ended without a pass on this seat.",
      time: course.running ? `The course takes explanations for another ${span(course.closesAt - now)}, by the chain's clock.` : "Now: anyone may lapse the seat.",
      need: course.running
        ? `Yes, when you are ready: write the explanation below. ${seat.failsLeft} failed reading${seat.failsLeft === 1 ? "" : "s"} left, ${seat.submissionsLeft} submission${seat.submissionsLeft === 1 ? "" : "s"} in all.`
        : "Nothing you can change: a lapsed seat's deposit and reward go to the sponsor.",
      leave: LEAVE,
      money: `Your deposit of ${dep} is held by the contract for this seat.`,
    };
  }
  if (seat.status === "pending" && current) {
    const pass = current.outcome === "pass";
    const open = now < current.appealEnd;
    return {
      now: pass
        ? "The validators read your explanation as covering every key idea. The sponsor may appeal once before it is paid."
        : "The validators read your explanation as missing a key idea or contradicting one. You may appeal once, or accept it and try again.",
      time: open ? `The appeal window closes in ${span(current.appealEnd - now)}.` : "The window has closed: anyone may settle it now, about a minute.",
      need: pass
        ? open
          ? "Nothing. It settles itself once anyone presses settle after the window."
          : "Press settle, or let anyone else do it."
        : mine
          ? open
            ? `Choose: settle now to try again at once, or appeal with a reason (stakes ${gen(BigInt(course.deposit) / 4n)}).`
            : "Press settle; then you can submit again."
          : "Nothing.",
      leave: LEAVE,
      money: pass ? `Your deposit and the reward, ${both} in all, are paid to your credit when it settles.` : `Your deposit of ${dep} stays held for the seat.`,
    };
  }
  const final: Record<string, string> = {
    passed: `Passed. ${both} went to the learner's credit; withdraw it from My desk.`,
    failed: "Three readings failed. The deposit and the seat's reward went to the sponsor.",
    lapsed: "The course ended before a pass. The deposit and the seat's reward went to the sponsor.",
  };
  return { now: final[seat.status] ?? "Settled.", time: "Done.", need: "Nothing.", leave: LEAVE, money: final[seat.status] ?? "" };
}

/** While the demo sponsor opens a fresh demo course. */
export function demoOpenGuide(): Guide {
  return {
    now: "The demo sponsor is opening a fresh demo course: a deposit of its own credit, then the course itself.",
    time: "About a minute.",
    need: "Nothing. Keep this tab open.",
    leave: "Yes. The course appears on the front page either way.",
    money: "None of yours. The demo sponsor holds the reward for every seat from its own credit.",
  };
}
