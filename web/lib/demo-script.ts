// The demo sponsor's two courses, word for word: one in English, one in Persian. The demo sponsor signs
// open_course with exactly these arguments and nothing a visitor types. Pure: node reads it in tests/unit.

import type { Course } from "./parse.ts";

const GEN = 10n ** 18n;
export const DEMO_DEPOSIT = GEN / 10n; // 0.1 GEN a seat
export const DEMO_REWARD = GEN / 20n; // 0.05 GEN for a pass
export const DEMO_SEATS = 40;
export const DEMO_WINDOW = 7 * 86400;
export const DEMO_HOLD = DEMO_REWARD * BigInt(DEMO_SEATS);

export type Lang = "en" | "fa";
export const LANGS: Lang[] = ["en", "fa"];

export const DEMO: Record<Lang, { title: string; question: string; ideas: string[] }> = {
  en: {
    title: "How GenLayer reaches agreement",
    question: "In your own words: how do GenLayer validators agree on the result of a non-deterministic step?",
    ideas: [
      "A leader proposes a result and the other validators redo the work themselves to check it",
      "If the result is disputed it can be appealed to a larger group of validators",
      "Results are compared with an equivalence rule instead of requiring identical bytes",
    ],
  },
  fa: {
    title: "جن‌لیر چطور به توافق می‌رسد",
    question: "با زبان خودت توضیح بده: اعتبارسنج‌های جن‌لیر چطور سر نتیجه‌ی یک کار غیرقطعی به توافق می‌رسند؟",
    ideas: [
      "یک رهبر نتیجه را پیشنهاد می‌کند و بقیه‌ی اعتبارسنج‌ها همان کار را خودشان دوباره انجام می‌دهند",
      "اگر کسی نتیجه را قبول نداشته باشد می‌تواند از گروه بزرگ‌تری از اعتبارسنج‌ها تجدیدنظر بخواهد",
      "نتیجه‌ها با یک قاعده‌ی هم‌ارزی مقایسه می‌شوند، نه با یکسان بودن کامل متن",
    ],
  },
};

/** open_course's arguments for one demo course. */
export function openArgs(lang: Lang): (string | bigint | number)[] {
  const d = DEMO[lang];
  return [d.title, d.question, d.ideas.join(" | "), DEMO_DEPOSIT, DEMO_REWARD, DEMO_SEATS, DEMO_WINDOW];
}

/** Which demo course a course is, by its words and its sponsor; "" for anyone else's. */
export function demoLangOf(course: Course, sponsor: string): Lang | "" {
  if (!sponsor || course.sponsor !== sponsor.toLowerCase()) return "";
  for (const l of LANGS) if (course.title === DEMO[l].title && course.ideas.join("|") === DEMO[l].ideas.join("|")) return l;
  return "";
}

/** The newest demo course of each language that still takes learners. */
export type DemoSet = Partial<Record<Lang, string>>;
export function liveDemos(rows: Course[], sponsor: string): DemoSet {
  const out: DemoSet = {};
  for (const c of rows) {
    const l = demoLangOf(c, sponsor);
    if (l && c.running && c.seatsLeft > 0) out[l] = c.id;
  }
  return out;
}
