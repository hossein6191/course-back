// Ready-made texts a visitor can drop into a form and then edit.
//
// The contract refuses an explanation that reads the same as one the course has already read, so a fixed sample
// would work once, for one visitor. Each sample for the demo lesson is therefore put together from several
// wordings of every part, in a random order: hundreds of different texts with the same meaning.
// Pure: node runs it in tests/unit against every combination.

import { DEMO, LANGS, type Lang } from "./demo-script.ts";

export type Kind = "full" | "partial" | "wrong";

type Parts = { open: string[]; redo: string[]; appeal: string[]; rule: string[]; wrong: string[] };

export const PARTS: Record<Lang, Parts> = {
  en: {
    open: ["Here is how I understand it.", "Let me put it simply.", "This is the way I would tell a friend.", "As far as I can see, it goes like this."],
    redo: [
      "One validator goes first and suggests an answer, and every other validator does the same job again on its own to see whether that answer holds up.",
      "The network picks one validator to lead and give its answer, then the rest repeat the whole task for themselves instead of just trusting it.",
      "First a single validator, the leader, puts an answer forward; after that the others run the same step independently and compare.",
    ],
    appeal: [
      "If somebody thinks the outcome is wrong, they can appeal it, and a bigger set of validators looks at it again.",
      "Anyone unhappy with the decision can challenge it, and then more validators than before are brought in to judge it.",
      "And a decision is not the last word: it can be appealed, which hands the question to a larger panel of validators.",
    ],
    rule: [
      "Their answers do not have to be the same letter for letter, because the contract sets a rule for when two answers count as equal.",
      "Two answers can be worded differently and still match, since what is checked is a rule of equivalence and not the exact text.",
      "Nobody expects identical output from an AI, so the answers are matched by an agreed rule about meaning the same thing, not byte by byte.",
    ],
    wrong: [
      "The other validators never repeat the work, they simply accept whatever the leader says.",
      "Only the leader does any work, and the rest sign its answer without checking anything.",
      "The leader's answer is always taken on trust and no other validator ever redoes the task.",
    ],
  },
  fa: {
    open: ["برداشت من این است.", "ساده بگویم.", "اگر بخواهم برای دوستم تعریف کنم، این‌طور می‌گویم.", "تا جایی که فهمیده‌ام ماجرا از این قرار است."],
    redo: [
      "اول یکی از اعتبارسنج‌ها جوابی می‌دهد و بعد هر کدام از بقیه همان کار را از اول خودش انجام می‌دهد تا ببیند آن جواب درست است یا نه.",
      "شبکه یک نفر را جلو می‌فرستد تا جواب بدهد، ولی بقیه به حرفش اکتفا نمی‌کنند و هر کدام کار را جداگانه تکرار می‌کنند.",
      "یک اعتبارسنج به‌عنوان رهبر جوابش را مطرح می‌کند، بعد دیگران مستقل از او همان مرحله را اجرا می‌کنند و جوابشان را با او می‌سنجند.",
    ],
    appeal: [
      "اگر کسی فکر کند نتیجه غلط است می‌تواند اعتراض کند و آن وقت تعداد بیشتری اعتبارسنج دوباره بررسی‌اش می‌کنند.",
      "هر کس از تصمیم راضی نباشد می‌تواند به آن اعتراض بزند تا جمع بزرگ‌تری از اعتبارسنج‌ها درباره‌اش قضاوت کند.",
      "تصمیم اول هم حرف آخر نیست، چون با اعتراض به دست گروهی پرتعدادتر از اعتبارسنج‌ها می‌رسد.",
    ],
    rule: [
      "لازم نیست جواب‌ها کلمه‌به‌کلمه یکی باشند، چون قرارداد قاعده‌ای دارد که می‌گوید کی دو جواب برابر حساب می‌شوند.",
      "دو جواب می‌توانند با جمله‌های متفاوت نوشته شده باشند و باز هم قبول شوند، چون معیار یک قاعده‌ی برابری است و نه متن دقیق.",
      "از هوش مصنوعی نمی‌شود خروجی کاملاً یکسان خواست، پس جواب‌ها را با قاعده‌ای می‌سنجند که هم‌معنی بودن را قبول می‌کند.",
    ],
    wrong: [
      "بقیه‌ی اعتبارسنج‌ها هیچ‌وقت کار را تکرار نمی‌کنند و هر چه رهبر بگوید همان را قبول می‌کنند.",
      "فقط رهبر کار می‌کند و دیگران بدون هیچ بررسی‌ای جوابش را امضا می‌کنند.",
      "جواب رهبر همیشه بی‌چون‌وچرا پذیرفته می‌شود و هیچ اعتبارسنج دیگری کار را از نو انجام نمی‌دهد.",
    ],
  },
};

const pick = <T>(list: T[], rnd: () => number): T => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];

/** One sample for the demo lesson: every idea, every idea but the appeal, or a text that contradicts the first idea. */
export function sampleFor(kind: Kind, lang: Lang, rnd: () => number = Math.random): string {
  const p = PARTS[lang];
  const body = [kind === "wrong" ? pick(p.wrong, rnd) : pick(p.redo, rnd), pick(p.rule, rnd)];
  if (kind !== "partial") body.push(pick(p.appeal, rnd));
  for (let i = body.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rnd() * (i + 1)));
    [body[i], body[j]] = [body[j], body[i]];
  }
  return [pick(p.open, rnd), ...body].join(" ");
}

/** The samples fit any course with the demo lesson's key ideas, in either language. */
export const isDemoLesson = (ideas: string[]) => LANGS.some((l) => DEMO[l].ideas.join("|") === ideas.join("|"));

export const KINDS: { key: Kind; en: string; fa: string; expect: string }[] = [
  { key: "full", en: "A full answer", fa: "جواب کامل", expect: "written to pass" },
  { key: "partial", en: "One idea left out", fa: "یک ایده جا افتاده", expect: "written to fail: no word about appeals" },
  { key: "wrong", en: "Contradicts an idea", fa: "خلاف یکی از ایده‌ها", expect: "written to fail: says nobody redoes the work" },
];

/** One-line reasons for an appeal, for each side. */
export const REASONS = {
  learner: [
    "The idea you marked missing is there, only said in other words; please read the text once more for its meaning.",
    "I explained this idea with an everyday description instead of the technical term, and that should count.",
    "Nothing I wrote goes against the key ideas; the sentence you read that way describes what would happen without the check.",
  ],
  sponsor: [
    "One key idea is only hinted at and never actually explained, so it should not count as covered.",
    "The text names the idea but does not say how it works, which is what the question asks for.",
  ],
};

/** Example courses for the sponsor's form. */
export const EXAMPLES: { label: string; title: string; question: string; ideas: string[] }[] = [
  {
    label: "Why the sky is blue",
    title: "Why the sky is blue",
    question: "In your own words: why does the sky look blue in the daytime?",
    ideas: ["Sunlight is a mixture of all colours", "Air scatters blue light much more strongly than red light", "The scattered blue light reaches our eyes from every part of the sky"],
  },
  {
    label: "How a vaccine works",
    title: "How a vaccine protects you",
    question: "In your own words: how does a vaccine protect a person from a disease?",
    ideas: ["It shows the immune system a harmless form or piece of the germ", "The immune system remembers that germ afterwards", "The next time the body responds faster and more strongly"],
  },
  {
    label: "چرا فصل داریم",
    title: "چرا زمین فصل دارد",
    question: "با زبان خودت توضیح بده: چرا روی زمین تابستان و زمستان داریم؟",
    ideas: ["محور زمین نسبت به مدارش کج است", "در طول سال هر نیمکره مدتی بیشتر رو به خورشید است", "تابش مستقیم‌تر و روز بلندتر هوا را گرم‌تر می‌کند"],
  },
];
