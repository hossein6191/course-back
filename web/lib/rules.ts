// The contract's own refusals, checked in the browser first so a visitor learns them before signing. Each
// mirrors contracts/course_back.py; the contract stays the judge. Pure: node runs it in tests/unit.

export const TITLE_MIN = 5, TITLE_MAX = 80;
export const QUESTION_MIN = 10, QUESTION_MAX = 240;
export const IDEA_MIN = 10, IDEA_MAX = 160;
export const IDEAS_MIN = 2, IDEAS_MAX = 4;
export const EXPLANATION_MIN = 60, EXPLANATION_MAX = 1500;
export const REASON_MIN = 10, REASON_MAX = 300;

const REFUSED = (cp: number) =>
  cp < 32 || (cp >= 127 && cp < 160) || (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069) || cp === 0xfeff;

/** "" when the text is one line of low to high characters once trimmed, else why not. */
export function textProblem(raw: string, low: number, high: number, what: string): string {
  const text = String(raw ?? "").trim();
  if (text.length < low || String(raw ?? "").length > high) return `${what} is ${low} to ${high} characters; this one is ${text.length}`;
  for (const ch of text) if (REFUSED(ch.codePointAt(0) ?? 0)) return `${what} is one line, with no control or direction characters`;
  return "";
}

export const norm = (t: string) => t.toLowerCase().split(/\s+/).filter(Boolean).join(" ");

/** The explanation's problem, or "": its length, its characters, and no key idea pasted word for word. */
export function checkExplanation(text: string, ideas: string[]): string {
  if (!text.trim()) return "Write your explanation first";
  const problem = textProblem(text.replace(/\n/g, " "), EXPLANATION_MIN, EXPLANATION_MAX, "The explanation");
  if (problem) return problem;
  if (/\n/.test(text.trim())) return "Write it as one paragraph: the contract takes one line";
  const n = norm(text);
  const i = ideas.findIndex((idea) => n.includes(norm(idea)));
  if (i >= 0) return `It contains key idea ${i + 1} word for word; say it in your own words`;
  return "";
}

export const checkReason = (reason: string) => (reason.trim() ? textProblem(reason, REASON_MIN, REASON_MAX, "The reason") : "Write the reason first");

/** The ideas as the sponsor types them, one per line, and their problem or "". */
export function checkIdeas(lines: string[]): string {
  const ideas = lines.map((l) => l.trim()).filter(Boolean);
  if (ideas.length < IDEAS_MIN || ideas.length > IDEAS_MAX) return `A course has ${IDEAS_MIN} to ${IDEAS_MAX} key ideas; this one has ${ideas.length}`;
  for (const [i, idea] of ideas.entries()) {
    if (idea.includes("|")) return `Key idea ${i + 1} may not contain |`;
    const p = textProblem(idea, IDEA_MIN, IDEA_MAX, `Key idea ${i + 1}`);
    if (p) return p;
  }
  if (new Set(ideas.map(norm)).size !== ideas.length) return "Each key idea is listed once";
  return "";
}
