// The demo sponsor, server side only (imported by app/api/demo/*). It holds one throwaway Studio secret,
// DEMO_KEY, and derives the sponsor's account from it (lib/demo-key.ts). It signs exactly two kinds of call:
//
//   deposit()          10 GEN of its own, when its credit cannot hold the next course's rewards;
//   open_course(...)   one of the two demo courses in lib/demo-script.ts, word for word.
//
// It keeps itself funded from Studio's faucet. It never enrolls, submits, appeals, settles, lapses or
// withdraws, and nothing a visitor types is ever signed. The key is never logged, returned or written anywhere.

import { createAccount, createClient } from "genlayer-js";
import { getAddress, type Address } from "viem";

import { balanceOf, contractAddress, newest, readCoursesOf, readCredit, studio, txStatus } from "./chain.ts";
import { deriveLab, keyProblem } from "./demo-key.ts";
import { DEMO_LIMITS, createLimiter } from "./demo-limit.ts";
import { DEMO_HOLD, LANGS, liveDemos, openArgs, type DemoSet, type Lang } from "./demo-script.ts";
import { quoteFees } from "./fees.ts";
import { decodeTx, isDone, rpc, sleep, type RawTx } from "./rpc.ts";

const GEN = 10n ** 18n;
export const RPC_DOWN = "Studio's RPC did not answer; try again in a minute";
export const NO_BALANCE = "the demo sponsor's account holds too little GEN and Studio's faucet did not top it up";

export type DemoStatus = { online: boolean; reason: string; sponsor: string; demos: DemoSet; credit: string };

const off = (reason: string, sponsor = ""): DemoStatus => ({ online: false, reason, sponsor, demos: {}, credit: "0" });
let derived: { raw: string; value: ReturnType<typeof deriveLab> } | null = null;
function lab() {
  const raw = process.env.DEMO_KEY ?? "";
  if (!derived || derived.raw !== raw) derived = { raw, value: deriveLab(raw) };
  return derived.value;
}

/** The sponsor signs from its own balance; Studio's faucet refills it when it holds less than it needs. */
async function ensureBalance(address: string, need: bigint): Promise<boolean> {
  const have = await balanceOf(address);
  if (have >= need) return true;
  try {
    await rpc("sim_fundAccount", { account_address: getAddress(address), amount: 30e18 });
  } catch {
    return false;
  }
  for (let i = 0; i < 8; i++) {
    await sleep(2000);
    try {
      if ((await balanceOf(address)) >= need) return true;
    } catch {
      /* one dropped read; ask again */
    }
  }
  return false;
}

async function currentDemos(address: string): Promise<DemoSet> {
  const rows = (await newest((o, l) => readCoursesOf(address, o, l, { fresh: true }), 10)).rows;
  return liveDemos(rows, address);
}

let cached: { at: number; value: DemoStatus } | null = null;

/** Whether the demo sponsor can act now, its public address, and its live demo courses. */
export async function demoStatusNow(opts: { fresh?: boolean } = {}): Promise<DemoStatus> {
  const problem = keyProblem(process.env.DEMO_KEY);
  if (problem) return off(problem);
  const l = lab();
  if (!l) return off("the key set does not derive a usable account; set another DEMO_KEY");
  if (!opts.fresh && cached && Date.now() - cached.at < 15_000) return cached.value;
  try {
    if (!(await ensureBalance(l.address, 3n * GEN))) return off(NO_BALANCE, l.address);
    const [demos, credit] = await Promise.all([currentDemos(l.address), readCredit(l.address, { fresh: true })]);
    const value: DemoStatus = { online: true, reason: "", sponsor: l.address, demos, credit: credit.toString() };
    cached = { at: Date.now(), value };
    return value;
  } catch {
    return off(RPC_DOWN, l.address);
  }
}

// ---- signing -------------------------------------------------------------------------------------

const limiter = createLimiter({ ...DEMO_LIMITS, perKeyMs: 8_000 });
let lastSent: { hash: string; at: number } | null = null;

async function stillMoving(): Promise<boolean> {
  if (!lastSent) return false;
  if (Date.now() - lastSent.at > DEMO_LIMITS.sentHoldMs) return !!(lastSent = null);
  try {
    const tx = await rpc<RawTx | null>("eth_getTransactionByHash", [lastSent.hash]);
    if (tx && isDone(decodeTx(tx))) {
      lastSent = null;
      return false;
    }
  } catch {
    /* unreadable now: still moving, as far as anyone can tell */
  }
  return true;
}

// One signature at a time: two calls signed at once would ask for the same nonce.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

async function sign(functionName: string, args: (string | number | bigint)[], value = 0n): Promise<string> {
  const l = lab()!;
  const hash = await serial(async () => {
    const client = createClient({ chain: studio, account: createAccount(l.key) });
    // Studio v0.123: every write carries the fees quoted for it (lib/fees.ts), paid from the sponsor's balance.
    const fees = await quoteFees(client);
    return client.writeContract({ address: contractAddress() as Address, functionName, args, value, fees } as never);
  });
  if (typeof hash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error("no hash");
  lastSent = { hash, at: Date.now() };
  return hash;
}

async function follow(hash: string, ms: number) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    await sleep(3000);
    try {
      const s = await txStatus(hash);
      if (isDone(s)) return s;
    } catch {
      /* a dropped poll; ask again */
    }
  }
  return null;
}

export type OpenAnswer = { ok: true; hashes: string[]; demos: DemoSet; note: string } | { ok: false; reason: string; retryAfter?: number };
export type ServerAnswer<T> = { status: number; body: T };
const no = (status: number, reason: string, retryAfter?: number): ServerAnswer<OpenAnswer> => ({ status, body: retryAfter ? { ok: false, reason, retryAfter } : { ok: false, reason } });

/**
 * POST /api/demo/open: opens whichever demo course (English, then Persian) has no live course with a free seat,
 * depositing first when the sponsor's credit cannot hold its rewards. One course per call.
 */
export async function openStep(): Promise<ServerAnswer<OpenAnswer>> {
  const s = await demoStatusNow({ fresh: true });
  if (!s.online) return no(503, "the demo sponsor is offline: " + s.reason);
  const missing = LANGS.find((x) => !s.demos[x]) as Lang | undefined;
  if (!missing) return { status: 200, body: { ok: true, hashes: [], demos: s.demos, note: "both demo courses are open" } };
  const lim = limiter.attempt("open", Date.now());
  if (!lim.ok) return no(429, `the demo sponsor was asked a moment ago; try again in ${lim.retryAfter} s`, lim.retryAfter);
  if (await stillMoving()) return no(409, "the demo sponsor is still waiting for its last transaction to be final; try again in a few seconds", 10);
  const l = lab()!;
  const hashes: string[] = [];
  try {
    if (BigInt(s.credit) < DEMO_HOLD) {
      if (!(await ensureBalance(l.address, 11n * GEN))) return no(503, NO_BALANCE);
      const dep = await sign("deposit", [], 10n * GEN);
      hashes.push(dep);
      if (!(await follow(dep, 45_000))) return { status: 200, body: { ok: true, hashes, demos: s.demos, note: "the demo sponsor is adding credit; ask again to open the course" } };
    }
    const open = await sign("open_course", openArgs(missing));
    hashes.push(open);
    cached = null;
    const r = await follow(open, 45_000);
    const demos = r ? await currentDemos(l.address) : s.demos;
    return { status: 200, body: { ok: true, hashes, demos, note: r ? "the demo course is open" : "the demo course is being opened" } };
  } catch {
    return no(502, "Studio did not take the demo sponsor's transaction; try again in a minute");
  }
}
