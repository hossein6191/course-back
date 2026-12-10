import assert from "node:assert/strict";
import test from "node:test";

import { checkExplanation, checkIdeas } from "../../lib/rules.ts";
import { readMask, mapCourse } from "../../lib/parse.ts";
import { DEMO, openArgs, demoLangOf } from "../../lib/demo-script.ts";

const ideas = ["A leader proposes a result and others redo it", "A disputed result can be appealed"];

test("an explanation that pastes a key idea is refused before signing", () => {
  const text = "Well, a leader proposes a result and others redo it, and that is roughly how the network gets there in the end.";
  assert.match(checkExplanation(text, ideas), /key idea 1/);
  assert.equal(checkExplanation("One validator suggests an answer, then the rest compute it again on their own; anyone unhappy may ask a bigger group.", ideas), "");
  assert.match(checkExplanation("too short", ideas), /60 to 1500/);
});

test("the ideas the sponsor types match the contract's limits", () => {
  assert.match(checkIdeas(["only one idea here"]), /2 to 4/);
  assert.match(checkIdeas(["same idea twice ok", "Same  idea twice ok"]), /once/);
  assert.match(checkIdeas(["a | b is not allowed", "another fine idea"]), /\|/);
  assert.equal(checkIdeas(DEMO.fa.ideas), "");
  assert.equal(checkIdeas(DEMO.en.ideas), "");
});

test("a mask reads letter by letter, and a malformed one is not read", () => {
  assert.deepEqual(readMask("CMU-N", 3), { ideas: ["C", "M", "U"], contra: "N" });
  assert.equal(readMask("CC-N", 3), null);
  assert.equal(readMask("CXC-N", 3), null);
});

test("a demo course is recognised by its sponsor and its words", () => {
  const args = openArgs("fa");
  const c = mapCourse({ course: "C4", sponsor: "0xAB", title: args[0], key_ideas: DEMO.fa.ideas, running: true, seats_left: 3 });
  assert.equal(demoLangOf(c, "0xab"), "fa");
  assert.equal(demoLangOf(c, "0xcd"), "");
});
