/* Course Back against GenLayer Studio (chain 61999, Studio v0.123, GenVM v0.4), with throwaway accounts.
 *
 *   npm ci                                       # genlayer-js 2.0.0 and viem 2.56.8, pinned
 *   node tests/on_chain/smoke.mjs                # the whole run, a little over an hour (the courses must end)
 *   RESUME=1 node tests/on_chain/smoke.mjs       # continue a run that was cut off
 *   STATE=/some/dir/run.json ...                 # the state file: keys, address, every step
 *
 * Every deploy and write carries the fees quoted by estimateTransactionFees, and every transaction is checked for
 * its status (FINALIZED) and its execution result (FINISHED_WITH_RETURN, or FINISHED_WITH_ERROR where a refusal is
 * the point). Four accounts the script generates and funds with sim_fundAccount play the story; no key is printed:
 *   SPONSOR  deploys the contract and opens two courses (C1: 3 seats, C2: 1 seat), 0.1 GEN deposit, 0.05 reward
 *   ANA      a learner who explains well in English
 *   BIJAN    a learner who first leaves out a key idea, appeals, and then explains in Persian
 *   CYRUS    takes the one seat of C2 and never submits; also tries what only others may do
 *
 * The real model reads the explanations, so the script expects the readings the texts were written for (a full
 * explanation passes, one without the appeal idea fails) and checks the money against whatever the network decided:
 * every account's movement is checked against a table built from the receipts, less its own fees, and the contract
 * must end holding nothing. A round no majority carried stores nothing, so it is sent again and both are kept.
 */
import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { generatePrivateKey } from "viem/accounts";
import { getAddress } from "viem";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const RPC = "https://studio.genlayer.com/api";
const EXPLORER = "https://explorer-studio.genlayer.com";
const STATE = process.env.STATE || join(tmpdir(), "course-back-smoke-state.json");
const RECORD = process.env.RECORD || STATE.replace(/\.json$/, "") + "-record.json";
const FILE = new URL("../../contracts/course_back.py", import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = () => new Date().toISOString().slice(11, 19);
const rpc = async (m, p) => {
  let last;
  for (let i = 0; i < 90; i++) {
    try {
      const r = await fetch(RPC, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) });
      const j = await r.json();
      if (j.error && (j.error.code === -32029 || j.error.code === -32429 || r.status === 429)) { await sleep(((j.error.data?.retry_after_seconds) || 20) * 1000); continue; }
      if (j.error) { last = new Error(m + ": " + JSON.stringify(j.error).slice(0, 200)); await sleep(6000); continue; }
      return j.result;
    } catch (e) { last = e; await sleep(4000); }
  }
  throw last;
};
let pass = 0, fail = 0;
const ok = (n, c, d = "") => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}${d ? "  - " + d : ""}`); return !!c; };
const GEN = 10n ** 18n;
const gen = (v) => (Number(v) / 1e18).toString();
const tally = (v) => `${v.agree} agree, ${v.disagree} disagree, ${v.idle} idle`;
const sha = (b) => createHash("sha256").update(b).digest("hex");
const big = (k, v) => (typeof v === "bigint" ? v.toString() : v);
// ---------- state ----------
const st = existsSync(STATE) && process.env.RESUME ? JSON.parse(readFileSync(STATE, "utf8")) : {};
st.keys = st.keys || {}; st.steps = st.steps || {}; st.views = st.views || {}; st.order = st.order || []; st.ids = st.ids || {};
const SOURCE_SHA = sha(readFileSync(FILE));
if (st.source_sha256 && st.source_sha256 !== SOURCE_SHA) { console.log(`the state file ${STATE} belongs to a run of another contract file; start without RESUME, or name another STATE`); process.exit(2); }
const save = () => {
  writeFileSync(STATE, JSON.stringify(st, big, 1));
  const { keys, ...shown } = st;       // the record carries no key
  writeFileSync(RECORD, JSON.stringify(shown, big, 1));
};
st.source_sha256 = SOURCE_SHA;
const ROLES = {
  sponsor: "SPONSOR, who deploys the contract and sponsors both courses",
  ana: "ANA, a learner who explains well in English",
  bijan: "BIJAN, a learner who leaves out a key idea first, then explains in Persian",
  cyrus: "CYRUS, who takes C2's seat and never submits, and tries what only others may do",
};
for (const k of Object.keys(ROLES)) st.keys[k] = st.keys[k] || generatePrivateKey();
const acct = {}, client = {};
for (const k of Object.keys(ROLES)) { acct[k] = createAccount(st.keys[k]); client[k] = createClient({ chain: studionet, account: acct[k] }); }
const rd = createClient({ chain: studionet });
st.accounts = Object.fromEntries(Object.keys(ROLES).map((k) => [k, getAddress(acct[k].address)]));
save();

const need = (value, what) => {
  if (value === undefined || value === null || value === "") {
    ok(`the receipt carries ${what}`, false, "stopping: nothing after this step can be sent without it");
    st.checks = { pass, fail }; save();
    process.exit(1);
  }
  return value;
};

const balance = async (a) => BigInt(await rpc("eth_getBalance", [a, "latest"]) || "0x0");
const nonceOf = async (a) => Number(BigInt(await rpc("eth_getTransactionCount", [a, "latest"]) || "0x0"));
const fundOnce = async (k, whole) => {
  st.funded = st.funded || {};
  if (st.funded[k]) return;
  await rpc("sim_fundAccount", { account_address: getAddress(acct[k].address), amount: whole * 1e18 });
  for (let i = 0; i < 20 && (await balance(acct[k].address)) === 0n; i++) await sleep(3000);
  st.funded[k] = String(await balance(acct[k].address)); save();
};

// ---------- fees: quoted by the network for every transaction ----------
const feesFor = async (who) => {
  const q = await client[who].estimateTransactionFees();
  if (!q?.distribution || q.feeValue === undefined) throw new Error("the network gave no fee quote");
  return { distribution: q.distribution, ...(q.messageAllocations ? { messageAllocations: q.messageAllocations } : {}), feeValue: q.feeValue };
};

// ---------- transactions ----------
const errText = (e) => String(e?.details || e?.shortMessage || e?.cause?.message || e?.message || e);
const sendRaw = async (who, what, make) => {
  const addr = acct[who].address;
  for (let i = 0; ; i++) {
    const n0 = await nonceOf(addr);
    try { return await make(); } catch (e) {
      const text = errText(e);
      if (i >= 8) throw e;
      console.log(`      ${what} was not taken (${text.slice(0, 90)}); looking again in 20s`);
      await sleep(20000);
      if ((await nonceOf(addr)) > n0) {
        const list = await rpc("sim_getTransactionsForAddress", [addr]);
        const hit = (list || []).find((t) => String(t.from_address).toLowerCase() === addr.toLowerCase() && Number(t.nonce) === n0);
        if (hit?.hash) return hit.hash;
        throw new Error(what + " landed but its hash could not be read back");
      }
    }
  }
};
const countVotes = (t) => { let a = 0, d = 0, idl = 0; for (const k in (t.consensus_data?.votes || {})) { const v = t.consensus_data.votes[k]; if (v === "agree") a++; else if (v === "disagree") d++; else idl++; } return { agree: a, disagree: d, idle: idl }; };
const wait = async (tx) => {
  let stuck = 0;
  for (let i = 0; i < 900; i++) {
    await sleep(4000);
    const t = await rpc("eth_getTransactionByHash", [tx]);
    if (t?.status === "FINALIZED") {
      const lr = t.consensus_data?.leader_receipt, one = Array.isArray(lr) ? lr[0] : lr;
      let msg = "";
      try { msg = Buffer.from(one.result, "base64").toString("utf8").replace(/[^\x20-\x7e]/g, " ").trim(); } catch (e) {}
      const v = countVotes(t);
      return { tx, status: t.status, result: t.result_name || "", exec: t.txExecutionResultName || "", msg, votes: v, applied: v.agree * 2 > v.agree + v.disagree + v.idle, address: t.data?.contract_address || t.to_address || "", fee_deposit: String(t.fees?.deposit || "0") };
    }
    if (t?.status === "UNDETERMINED" && (stuck = stuck + 1) > 150) return { tx, status: "UNDETERMINED", result: t.result_name || "", exec: "", msg: "UNDETERMINED", votes: countVotes(t), applied: false, address: "", fee_deposit: "0" };
    if (t?.status === "CANCELED") return { tx, status: "CANCELED", result: "", exec: "", msg: "CANCELED", votes: { agree: 0, disagree: 0, idle: 0 }, applied: false, address: "", fee_deposit: "0" };
    if (i > 0 && i % 75 === 0) console.log(`      [${stamp()}] still ${t?.status || "unknown"} after ${Math.round(i * 4 / 60)} minutes: ${tx}`);
  }
  return { tx, status: "TIMEOUT", result: "", exec: "", msg: "TIMEOUT", votes: { agree: 0, disagree: 0, idle: 0 }, applied: false, address: "", fee_deposit: "0" };
};
const jsonOf = (msg) => { const b = String(msg).indexOf("{"); if (b === -1) return null; try { return JSON.parse(String(msg).slice(b)); } catch (e) { return null; } };

// What a step moved for its sender, fees aside, read off its own receipt: value it kept, value it returned, value
// a withdrawal paid out. Every payout of this contract goes to credit, so nobody but the sender moves in a step.
const contractDelta = (fn, value, j, exec) => {
  if (exec !== "FINISHED_WITH_RETURN") return 0n;   // a raised call takes nothing
  if (fn === "withdraw") return BigInt(j?.withdrawn || 0);
  if (j && j.ok === false) return -value + BigInt(j.returned || 0);
  return -value;
};

// One step: a signed transaction with fees, its status and execution result, its tally, what it returned, and the
// sender's balance before and after. The fee is what the balance moved beyond the receipt's own movement; it must
// be at least zero and at most the deposit the transaction carried. A balance that does not fit is read once more
// a few seconds later before it is failed: an emitted transfer can land a moment after the receipt.
const call = async (id, who, fn, args = [], opt = {}) => {
  const value = opt.value || 0n;
  if (!st.steps[id]) { st.steps[id] = { id, who, fn, args: args.map(String), value: String(value), tries: [] }; st.order.push(id); }
  const rec = st.steps[id];
  if (!rec.done) {
    let r;
    for (;;) {
      if (!rec.pending) {
        rec.before = String(await balance(acct[who].address));
        const fees = await feesFor(who);
        rec.fee_quote = String(fees.feeValue);
        rec.pending = await sendRaw(who, fn, () => client[who].writeContract({ address: st.contract, functionName: fn, args, ...(value ? { value } : {}), fees }));
        save();
      }
      r = await wait(rec.pending);
      const j = jsonOf(r.msg);
      const want = contractDelta(fn, value, j, r.exec);
      let after = await balance(acct[who].address);
      let charged = want - (after - BigInt(rec.before));
      // an emitted transfer can land some seconds after the receipt: read again until the balance fits
      for (let k = 0; k < 8 && (charged < 0n || charged > BigInt(rec.fee_quote)); k++) { await sleep(8000); after = await balance(acct[who].address); charged = want - (after - BigInt(rec.before)); }
      rec.tries.push({ tx: r.tx, status: r.status, result: r.result, exec: r.exec, votes: r.votes, applied: r.applied, msg: r.msg, moved: String(want), fee: String(charged), fee_quote: rec.fee_quote, at: stamp() });
      rec.pending = null; save();
      console.log(`      [${stamp()}] ${who.toUpperCase()} ${fn}(${args.map((x) => String(x).slice(-32)).join(", ")})${value ? " +" + gen(value) + " GEN" : ""}  ${r.tx}  ${r.status} ${r.exec}  ${tally(r.votes)}  fee ${gen(charged)}`);
      if (r.msg === "TIMEOUT" || rec.tries.length >= 4) break;
      if (!r.applied && ["submit", "appeal"].includes(fn)) { console.log("      the validators did not carry that round (" + tally(r.votes) + "), so nothing was stored; sending it again"); continue; }
      break;
    }
    rec.done = true; save();
  }
  const last = rec.tries[rec.tries.length - 1];
  return { ...last, j: jsonOf(last.msg), tries: rec.tries };
};
const done = (r) => r.status === "FINALIZED" && r.exec === "FINISHED_WITH_RETURN";
const feeOk = (r) => BigInt(r.fee) >= 0n && BigInt(r.fee) <= BigInt(r.fee_quote);
const refused = (r, words) => r.status === "FINALIZED" && r.exec === "FINISHED_WITH_ERROR" && r.msg.includes(words) && feeOk(r);
const votes = (r) => r.tries.map((t) => tally(t.votes)).join(", then ");

const deploy = async (id, who) => {
  if (!st.steps[id]) { st.steps[id] = { id, who, fn: "deploy course_back.py", args: [], value: "0", tries: [] }; st.order.push(id); }
  const rec = st.steps[id];
  if (!rec.done) {
    const code = readFileSync(FILE, "utf8");
    for (;;) {
      if (!rec.pending) {
        rec.before = String(await balance(acct[who].address));
        const fees = await feesFor(who);
        rec.fee_quote = String(fees.feeValue);
        rec.pending = await sendRaw(who, "deploy", () => client[who].deployContract({ code, args: [], leaderOnly: false, fees }));
        save();
      }
      const r = await wait(rec.pending);
      const charged = BigInt(rec.before) - (await balance(acct[who].address));
      rec.tries.push({ tx: r.tx, status: r.status, result: r.result, exec: r.exec, votes: r.votes, applied: r.applied, msg: r.msg.slice(0, 300), moved: "0", fee: String(charged), fee_quote: rec.fee_quote, at: stamp() });
      rec.address = r.address; rec.pending = null; save();
      console.log(`      [${stamp()}] ${who.toUpperCase()} deploy course_back.py  ${r.tx}  ${r.status} ${r.exec}  ${tally(r.votes)}  ${r.address}`);
      if (r.applied || r.msg === "TIMEOUT" || rec.tries.length >= 3) break;
    }
    rec.done = true; save();
  }
  return { address: rec.address, ...rec.tries[rec.tries.length - 1] };
};

// ---------- reads: paced, and made again on a 429 or on "Contract not found" ----------
let lastRead = 0;
const read = async (fn, args = []) => {
  for (let i = 0; i < 30; i++) {
    const gap = 3500 - (Date.now() - lastRead);
    if (gap > 0) await sleep(gap);
    lastRead = Date.now();
    try { return JSON.parse(String(await rd.readContract({ address: st.contract, functionName: fn, args }))); } catch (e) {
      if (i === 29) return { error: "VIEW ERROR " + fn + ": " + errText(e).slice(0, 100) };
      await sleep(/rate|429|limit/i.test(errText(e)) ? 25000 : 10000);
    }
  }
};
const seen = async (id, fn, args = []) => { if (!st.views[id]) { st.views[id] = { fn, args, at: stamp(), out: await read(fn, args) }; save(); } return st.views[id].out; };
const untilPast = async (cid, instant, what) => {
  for (;;) {
    const row = await read("course", [cid]);
    const now = Number(row.now > 0 ? row.now : Math.floor(Date.now() / 1000));
    const left = Number(instant) - now;
    if (left <= -5) return;
    console.log(`      [${stamp()}] waiting ${left + 20} s, by the chain clock, for ${what}`);
    await sleep((left + 20) * 1000);
  }
};

// ---------- the demonstration: the same course and texts as tests/test_pure.py ----------
const TITLE = "How GenLayer reaches agreement";
const QUESTION = "In your own words: how do GenLayer validators agree on the result of a non-deterministic step?";
const IDEAS = ["A leader proposes a result and the other validators redo the work themselves to check it",
  "If the result is disputed it can be appealed to a larger group of validators",
  "Results are compared with an equivalence rule instead of requiring identical bytes"];
const KEY_IDEAS = IDEAS.join(" | ");
const GOOD = "One validator, the leader, runs the step and proposes an answer; every other validator runs the same step on its own and votes on whether the leader's answer matches. A loser can appeal, and then more validators look again. Matching uses an equivalence rule written into the contract, so two answers can count as the same without being the same text.";
const GOOD_FA = "یک اعتبارسنج به نام رهبر کار را انجام می‌دهد و نتیجه را پیشنهاد می‌کند و بقیه همان کار را خودشان دوباره انجام می‌دهند. اگر کسی قبول نداشت می‌تواند تجدیدنظر بخواهد و گروه بزرگ‌تری دوباره نگاه می‌کند. مقایسه با قاعده‌ی هم‌ارزی انجام می‌شود، نه با یکسان بودن کامل متن.";
const NO_APPEAL = "The leader runs the step and proposes an answer, then the others redo it on their own and vote. They decide whether the answers match with an equivalence rule from the contract, not by exact text.";
const REASON = "The explanation says the others redo the work and vote, which is how a disputed result gets looked at again.";
const DEP = GEN / 10n, REWARD = GEN / 20n, STAKE = DEP / 4n, WINDOW = 3600, APPEAL = 600;
const PUT = { sponsor: GEN / 2n, ana: 3n * GEN / 10n, bijan: 3n * GEN / 10n, cyrus: GEN / 5n };

await fundOnce("sponsor", 2); await fundOnce("ana", 1); await fundOnce("bijan", 1); await fundOnce("cyrus", 1);
if (!st.start) { st.start = {}; for (const k of Object.keys(ROLES)) st.start[k] = String(await balance(acct[k].address)); st.started = new Date().toISOString(); save(); }
console.log(`[${stamp()}] ${Object.keys(ROLES).map((k) => k.toUpperCase().padEnd(8) + st.accounts[k] + "  " + ROLES[k]).join("\n           ")}`);
const policy = await client.sponsor.estimateTransactionFees();
ok("the network charges fees (Studio v0.123), and quotes a deposit for every transaction", policy?.policy?.enabled === true && BigInt(policy.feeValue) > 0n, `fee deposit quoted ${gen(policy.feeValue)} GEN`);

const ids = st.ids;
// credit each account should hold, built from what the network decided
const CREDIT = st.credit ? Object.fromEntries(Object.entries(st.credit).map(([k, v]) => [k, BigInt(v)])) : { sponsor: 0n, ana: 0n, bijan: 0n, cyrus: 0n };
const keep = () => { st.credit = Object.fromEntries(Object.entries(CREDIT).map(([k, v]) => [k, String(v)])); save(); };

// A: deploy, deposits, two courses
const d = await deploy("deploy", "sponsor");
st.contract = need(d.address, "the contract address"); save();
ok("SPONSOR deploys contracts/course_back.py", d.status === "FINALIZED" && d.applied, `${tally(d.votes)}  ${st.contract}`);
for (const who of Object.keys(PUT)) {
  const r = await call("deposit_" + who, who, "deposit", [], { value: PUT[who] });
  if (!st.steps["deposit_" + who].counted) { CREDIT[who] += PUT[who]; st.steps["deposit_" + who].counted = true; keep(); }
  ok(`${who.toUpperCase()} deposits ${gen(PUT[who])} GEN of credit`, done(r) && r.j?.ok === true && feeOk(r), `${votes(r)}`);
}
const empty = await call("deposit_empty", "cyrus", "deposit", []);
ok("CYRUS's empty deposit is refused without raising", done(empty) && empty.j?.ok === false, empty.msg.slice(0, 120));
const c1 = await call("openC1", "sponsor", "open_course", [TITLE, QUESTION, KEY_IDEAS, DEP, REWARD, 3, WINDOW]);
ids.C1 = need(c1.j?.course, "C1's id"); ids.C1closes = c1.j?.closes_at;
if (!st.steps.openC1.counted) { CREDIT.sponsor -= 3n * REWARD; st.steps.openC1.counted = true; keep(); }
ok(`SPONSOR opens ${ids.C1}: three seats, 0.1 GEN deposit, 0.05 GEN reward, the 0.15 GEN pool held`, done(c1) && c1.j?.pool === String(3n * REWARD) && feeOk(c1), votes(c1));
const c2 = await call("openC2", "sponsor", "open_course", [TITLE + " (second run)", QUESTION, KEY_IDEAS, DEP, REWARD, 1, WINDOW]);
ids.C2 = need(c2.j?.course, "C2's id"); ids.C2closes = c2.j?.closes_at;
if (!st.steps.openC2.counted) { CREDIT.sponsor -= REWARD; st.steps.openC2.counted = true; keep(); }
ok(`SPONSOR opens ${ids.C2}: one seat`, done(c2) && c2.j?.pool === String(REWARD), votes(c2));

// B: seats and refusals
const se = await call("enrollSponsor", "sponsor", "enroll", [ids.C1]);
ok("SPONSOR may not take a seat in its own course", refused(se, "may not take a seat"), se.msg.slice(0, 120));
for (const [who, cid, key] of [["ana", ids.C1, "EA"], ["bijan", ids.C1, "EB"], ["cyrus", ids.C2, "EC"]]) {
  const r = await call("enroll_" + who, who, "enroll", [cid]);
  ids[key] = need(r.j?.enrollment, who + "'s enrollment");
  if (!st.steps["enroll_" + who].counted) { CREDIT[who] -= DEP; st.steps["enroll_" + who].counted = true; keep(); }
  ok(`${who.toUpperCase()} takes a seat in ${cid}: ${ids[key]}, 0.1 GEN deposit held`, done(r) && r.j?.deposit === String(DEP), votes(r));
}
save();
const wrong = await call("submitWrong", "cyrus", "submit", [ids.EA, GOOD]);
ok(`CYRUS submits for ANA's seat ${ids.EA}: refused`, refused(wrong, "only the learner"), wrong.msg.slice(0, 120));
const copied = await call("submitCopied", "bijan", "submit", [ids.EB, "My answer is simply this: " + IDEAS[1] + ", and that is what I learned."]);
ok("BIJAN pastes a key idea word for word: refused before any model is asked", refused(copied, "word for word"), copied.msg.slice(0, 140));

// C: ANA passes; the sponsor waives its appeal
const sa = await call("submitA", "ana", "submit", [ids.EA, GOOD]);
ids.SA = need(sa.j?.submission, "ANA's submission");
ok(`ANA's explanation is read: ${sa.j?.outcome} ${sa.j?.mask} (written to pass: every idea covered)`, done(sa) && sa.j?.outcome === "pass" && sa.j?.mask === "CCC-N", `${votes(sa)}  ${sa.msg.slice(0, 200)}`);
const dup = await call("submitDup", "bijan", "submit", [ids.EB, GOOD.toUpperCase()]);
ok("BIJAN sends ANA's explanation in capitals: refused as already read", refused(dup, "already read"), dup.msg.slice(0, 140));
if (sa.j?.outcome === "pass") {
  const w = await call("settleA", "sponsor", "settle", [ids.SA]);
  if (!st.steps.settleA.counted && done(w)) { CREDIT.ana += DEP + REWARD; st.steps.settleA.counted = true; keep(); }
  ok(`SPONSOR settles ${ids.SA} at once, waiving its appeal: ANA passed, 0.15 GEN to her credit`, done(w) && w.j?.settled_by === "waived" && w.j?.status === "passed", votes(w));
}

// D: BIJAN leaves out the appeal idea, appeals, then explains in Persian
const sb = await call("submitB1", "bijan", "submit", [ids.EB, NO_APPEAL]);
ids.SB1 = need(sb.j?.submission, "BIJAN's first submission");
ok(`BIJAN's first explanation is read: ${sb.j?.outcome} ${sb.j?.mask} (written to fail: the appeal idea is missing)`, done(sb) && sb.j?.outcome === "fail" && sb.j?.mask?.[1] === "M", `${votes(sb)}  ${sb.msg.slice(0, 200)}`);
let bijanPassed = false;
if (sb.j?.outcome === "fail") {
  const ap = await call("appealB1", "bijan", "appeal", [ids.SB1, REASON]);
  const res = ap.j?.result;
  if (!st.steps.appealB1.counted && done(ap)) {
    if (res === "upheld") { CREDIT.bijan -= STAKE; CREDIT.sponsor += STAKE; }
    if (ap.j?.final === "pass") { CREDIT.bijan += DEP + REWARD; }
    st.steps.appealB1.counted = true; keep();
  }
  bijanPassed = ap.j?.final === "pass";
  ok(`BIJAN appeals ${ids.SB1}: ${res}, ${ap.j?.appeal_outcome} ${ap.j?.mask}; the stake ${res === "upheld" ? "to the sponsor" : "back to BIJAN"}`, done(ap) && ["upheld", "overturned"].includes(res) && feeOk(ap), `${votes(ap)}  ${ap.msg.slice(0, 220)}`);
}
if (!bijanPassed) {
  const sf = await call("submitB2", "bijan", "submit", [ids.EB, GOOD_FA]);
  ids.SB2 = need(sf.j?.submission, "BIJAN's Persian submission");
  ok(`BIJAN's Persian explanation is read: ${sf.j?.outcome} ${sf.j?.mask} (written to pass)`, done(sf) && sf.j?.outcome === "pass" && sf.j?.mask === "CCC-N", `${votes(sf)}  ${sf.msg.slice(0, 200)}`);
  if (sf.j?.outcome === "pass") {
    ids.SB2end = sf.j?.appeal_end; save();
    const early = await call("settleB2early", "cyrus", "settle", [ids.SB2]);
    ok("CYRUS may not settle a pass inside its appeal window", refused(early, "may be appealed"), early.msg.slice(0, 140));
    if (!st.steps.settleB2?.done) await untilPast(ids.C1, Number(ids.SB2end || 0), `${ids.SB2}'s appeal window`);
    const w = await call("settleB2", "cyrus", "settle", [ids.SB2]);
    if (!st.steps.settleB2.counted && done(w)) { CREDIT.bijan += DEP + REWARD; st.steps.settleB2.counted = true; keep(); }
    ok(`CYRUS settles ${ids.SB2} after the window: BIJAN passed`, done(w) && w.j?.settled_by === "window" && w.j?.status === "passed", votes(w));
  }
}

// E: the courses end
const lateEarly = await call("lapseEarly", "cyrus", "lapse", [ids.EC]);
ok("CYRUS lapses his own seat before C2 ends: refused", refused(lateEarly, "runs until"), lateEarly.msg.slice(0, 120));
if (!st.steps.lapseC?.done) await untilPast(ids.C2, Number(ids.C2closes || 0), `${ids.C2} to end`);
if (!st.steps.closeC1?.done) await untilPast(ids.C1, Number(ids.C1closes || 0), `${ids.C1} to end`);
const lp = await call("lapseC", "ana", "lapse", [ids.EC]);
if (!st.steps.lapseC.counted && done(lp)) { CREDIT.sponsor += DEP + REWARD; st.steps.lapseC.counted = true; keep(); }
ok(`ANA lapses CYRUS's seat ${ids.EC} after ${ids.C2} ended: 0.15 GEN to the sponsor`, done(lp) && lp.j?.to_sponsor === String(DEP + REWARD), votes(lp));
const cl1 = await call("closeC1", "cyrus", "close_course", [ids.C1]);
if (!st.steps.closeC1.counted && done(cl1)) { CREDIT.sponsor += REWARD; st.steps.closeC1.counted = true; keep(); }
ok(`CYRUS closes ${ids.C1}: the untaken seat's 0.05 GEN back to the sponsor`, done(cl1) && cl1.j?.returned === String(REWARD), votes(cl1));
const cl2 = await call("closeC2", "cyrus", "close_course", [ids.C2]);
ok(`CYRUS closes ${ids.C2}: no untaken seat`, done(cl2) && cl2.j?.returned === "0", votes(cl2));

// F: views, code, money
const row = await seen("courseC1", "course", [ids.C1]);
ok(`course(${ids.C1}): closed, two passed, nothing left in the pool`, row.status === "closed" && row.passed === 2 && row.pool === "0" && row.key_ideas?.length === 3, JSON.stringify({ status: row.status, passed: row.passed, pool: row.pool }));
const stats = await seen("stats", "stats", []);
ok("stats(): two courses, three seats, two passed, one lapsed, nothing held", stats.courses === 2 && stats.enrollments === 3 && stats.passed === 2 && stats.lapsed === 1 && stats.held === "0", JSON.stringify(stats));
const rules = await seen("rules", "rules", []);
ok("rules(): both questions word for word", String(rules.questions?.ideas).startsWith("For each numbered key idea") && String(rules.questions?.contradicts).startsWith("Does the EXPLANATION assert") && String(rules.compared).includes("exact equality"), Object.keys(rules).join(","));
const file = readFileSync(FILE);
const chain = Buffer.from(String(await rpc("gen_getContractCode", [st.contract])), "base64");
st.code = { address: st.contract, bytes: chain.length, sha256: sha(chain), file_bytes: file.length, file_sha256: sha(file), identical: Buffer.compare(chain, file) === 0 };
save();
ok(`the code deployed at ${st.contract} is byte for byte contracts/course_back.py`, st.code.identical, `${chain.length} bytes, sha256 ${st.code.sha256}`);
const before = await read("stats", []);
let held = await balance(st.contract);
if (String(held) !== before.balance_owed) { await sleep(8000); held = await balance(st.contract); }
ok("before the withdrawals the contract holds exactly what it owes", String(held) === before.balance_owed && before.held === "0", `${gen(held)} GEN held, ${gen(before.balance_owed)} owed`);
for (const who of Object.keys(ROLES)) {
  const r = await call("withdraw_" + who, who, "withdraw", []);
  ok(`${who.toUpperCase()} withdraws its ${gen(CREDIT[who])} GEN of credit`, done(r) && r.j?.withdrawn === String(CREDIT[who]) && feeOk(r), `${votes(r)}  ${r.msg.slice(0, 120)}`);
}
const after = await read("stats", []);
held = await balance(st.contract);
if (held !== 0n) { await sleep(8000); held = await balance(st.contract); }
ok("the contract ends holding nothing and owing nothing", held === 0n && after.balance_owed === "0", `${held} held, ${after.balance_owed} owed`);
st.end = {}; for (const k of Object.keys(ROLES)) st.end[k] = String(await balance(acct[k].address));
st.ended = new Date().toISOString(); save();
const table = {}, fees = {};
for (const k of Object.keys(ROLES)) { table[k] = 0n; fees[k] = 0n; }
for (const id of st.order) { const s = st.steps[id]; for (const t of s.tries) { table[s.who] += BigInt(t.moved); fees[s.who] += BigInt(t.fee); } }
const WANT = Object.fromEntries(Object.keys(ROLES).map((k) => [k, CREDIT[k] - PUT[k]]));
st.money = Object.fromEntries(Object.keys(ROLES).map((k) => [k, { moved: String(table[k]), want: String(WANT[k]), fees: String(fees[k]), net: String(BigInt(st.end[k]) - BigInt(st.start[k])) }])); save();
ok("the money table: every account moved exactly what the readings decided, less only its own fees",
  Object.keys(ROLES).every((k) => table[k] === WANT[k] && BigInt(st.end[k]) - BigInt(st.start[k]) === table[k] - fees[k]),
  Object.keys(ROLES).map((k) => `${k.toUpperCase()} ${gen(table[k])} (fees ${gen(fees[k])})`).join("  "));

st.checks = { pass, fail }; save();
console.log(`\n${pass} passed, ${fail} failed`);
console.log(`Course Back: ${st.contract}  ${EXPLORER}/address/${st.contract}`);
console.log("transactions:", st.order.reduce((n, id) => n + st.steps[id].tries.length, 0), "in", st.order.length, "steps; sent a second time:", st.order.filter((id) => st.steps[id].tries.length > 1).join(", ") || "none");
for (const id of st.order) { const s = st.steps[id], j = jsonOf(s.tries.at(-1)?.msg || ""); if (["submit", "appeal"].includes(s.fn) && j?.mask) console.log(`${id.padEnd(14)} ${s.tries.map((t) => t.tx + " " + tally(t.votes)).join(" | ")}  ${j.outcome || j.result} ${j.mask}`); }
console.log("record:", RECORD.split("/").pop(), "(next to the state file; it carries no key)");
process.exit(fail ? 1 : 0);
