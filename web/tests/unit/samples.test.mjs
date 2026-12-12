import assert from "node:assert/strict";
import test from "node:test";

import { DEMO } from "../../lib/demo-script.ts";
import { checkExplanation, checkIdeas, checkReason, norm, textProblem } from "../../lib/rules.ts";
import { EXAMPLES, KINDS, PARTS, REASONS, isDemoLesson, sampleFor } from "../../lib/samples.ts";

test("every sample passes the form's checks in both demo courses", () => {
  for (const lang of ["en", "fa"]) for (const k of KINDS) for (let i = 0; i < 400; i++) {
    const t = sampleFor(k.key, lang);
    for (const c of ["en", "fa"]) assert.equal(checkExplanation(t, DEMO[c].ideas), "", t);
  }
});

test("samples vary enough that visitors rarely meet a text already read", () => {
  for (const lang of ["en", "fa"]) {
    const seen = new Set(Array.from({ length: 5000 }, () => norm(sampleFor("full", lang))));
    assert.ok(seen.size > 500, String(seen.size));
  }
});

test("the partial sample holds no appeal sentence, the wrong one no redo sentence", () => {
  for (const lang of ["en", "fa"]) for (let i = 0; i < 200; i++) {
    const partial = sampleFor("partial", lang);
    const wrong = sampleFor("wrong", lang);
    assert.ok(!PARTS[lang].appeal.some((x) => partial.includes(x)));
    assert.ok(!PARTS[lang].redo.some((x) => wrong.includes(x)));
  }
});

test("example courses and appeal reasons pass the contract's limits", () => {
  for (const x of EXAMPLES) {
    assert.equal(checkIdeas(x.ideas), "", x.label);
    assert.equal(textProblem(x.title, 5, 80, "t") + textProblem(x.question, 10, 240, "q"), "");
  }
  for (const r of [...REASONS.learner, ...REASONS.sponsor]) assert.equal(checkReason(r), "");
  assert.ok(isDemoLesson(DEMO.fa.ideas) && !isDemoLesson(["a", "b"]));
});
