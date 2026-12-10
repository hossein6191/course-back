// Chain access: the one file that knows how the site talks to the Course Back contract. Reads go through readContract
// (gen_call) with the retry policy in lib/rpc.ts. A failed read is never "no data" and never proof that a write
// failed. Studio allows about 30 gen_call a minute from one browser, so in the browser every view answer is
// cached for 20 s and invalidateReads() drops the cache once a transaction is final.

import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { getAddress, type Address } from "viem";

import { notify } from "./browser-store.ts";
import { contractAddress } from "./config.ts";
import { noteChainNow } from "./clock.ts";
import { quoteFees } from "./fees.ts";
import { sentence } from "./format.ts";
import { asRow, mapCourse, mapCredit, mapPage, mapSeat, mapStats, mapSubmission, str, type Course, type Paged, type Seat, type Stats, type Submission } from "./parse.ts";
import { RATE_LIMITED, createReadCache, decodeTx, isMissingMethodError, noteFailure, rpc, sleep, waitForCooldown, withRetry, type DecodedTx, type RawTx } from "./rpc.ts";
import { chainName, getChainId, getSigner } from "./wallet.ts";

export { RATE_LIMITED, contractAddress };

export const CHAIN_ID = 61999;
export const RPC_URL = "https://studio.genlayer.com/api";
export const EXPLORER_URL = "https://explorer-studio.genlayer.com";

export const NETWORK_ERROR = "could not reach the network";
export const FAUCET_REFUSED = "Studio refused the faucet request (it allows 30 requests a minute from one browser). Try again in a minute.";

export const studio = {
  ...studionet,
  rpcUrls: { ...studionet.rpcUrls, default: { http: [RPC_URL] } },
  blockExplorers: { default: { name: "GenLayer Studio Explorer", url: EXPLORER_URL } },
};

const reader = () => createClient({ chain: studio });

const onServer = typeof window === "undefined";
const views = createReadCache<unknown>(onServer ? 0 : 20_000);
let moved = 0;
export const chainVersion = (): number => moved;
export const invalidateReads = () => {
  views.clear();
  moved++;
  notify();
};

type Fresh = { fresh?: boolean };
export type Arg = string | number | bigint;

/** The views the site's own /api/view route will read for a browser; nothing else is forwarded. */
export const VIEW_FNS = new Set(["course", "courses", "courses_of", "enrollment", "seat", "enrollments_of", "enrollments_by", "submission", "submissions_of", "credit", "stats", "rules"]);

const toJson = (raw: unknown): string =>
  typeof raw === "string"
    ? raw
    : JSON.stringify(raw, (_k, v) => (typeof v === "bigint" ? v.toString() : v instanceof Map ? Object.fromEntries(v) : v));

/**
 * One view, read straight from Studio. Used on the server only: the browser asks /api/view instead,
 * because Studio allows about 30 contract reads a minute from one client and a page needs more.
 * A rate-limited read waits out Studio's cooldown and tries again, up to four times.
 */
export async function viewOnServer(fn: string, args: Arg[]): Promise<string> {
  const address = contractAddress();
  for (let i = 0; ; i++) {
    try {
      const raw = await withRetry(() => reader().readContract({ address: address as Address, functionName: fn, args: args as never }), {
        bucket: "gen",
        giveUp: isMissingMethodError,
      });
      return toJson(raw);
    } catch (e) {
      if (i >= 3 || !(e instanceof Error) || e.message !== RATE_LIMITED) throw e;
      await waitForCooldown("gen");
    }
  }
}

// A per-tab nonce, so reads after this tab's own transaction skip answers the shared cache still holds.
const tabNonce = Math.random().toString(36).slice(2, 8);
/** Pauses between a browser's tries of /api/view: about a minute in all before a read is called failed. */
const VIEW_RETRY_MS = [1500, 3000, 5000, 8000, 12000, 15000, 15000];

async function viewInBrowser(fn: string, args: Arg[], bust: boolean): Promise<unknown> {
  const q = new URLSearchParams({ fn, args: JSON.stringify(args.map((a) => (typeof a === "bigint" ? Number(a) : a))) });
  if (moved) q.set("v", `${tabNonce}-${moved}`);
  if (bust) q.set("t", String(Date.now()));
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(`/api/view?${q}`);
      if (res.ok) return await res.text();
      if (res.status === 404 || res.status === 400) throw new Error(NETWORK_ERROR);
    } catch (e) {
      if (e instanceof Error && e.message === NETWORK_ERROR) throw e;
    }
    if (i >= VIEW_RETRY_MS.length) throw new Error(NETWORK_ERROR);
    await sleep(VIEW_RETRY_MS[i]);
  }
}

async function view(fn: string, args: Arg[] = [], opts: Fresh = {}): Promise<unknown> {
  const address = contractAddress();
  const key = `${address.toLowerCase()}|${fn}|${args.map(String).join("|")}`;
  if (opts.fresh) views.forget(key);
  try {
    const raw = await views.get(key, () => (onServer ? viewOnServer(fn, args) : viewInBrowser(fn, args, !!opts.fresh)));
    return asRow(raw);
  } catch {
    throw new Error(NETWORK_ERROR);
  }
}

export const PAGE = 20;

/** Every answer that carries the chain's clock moves the page's countdowns onto it. */
const clocked = <T extends { now: number } | null>(x: T): T => {
  if (x) noteChainNow(x.now);
  return x;
};

export const readCourse = async (id: string, o: Fresh = {}): Promise<Course | null> => clocked(mapCourse(await view("course", [id], o)));
export const readSeat = async (id: string, o: Fresh = {}): Promise<Seat | null> => mapSeat(await view("enrollment", [id], o));
/** The visitor's seat in a course, or null when it has none. */
export const readSeatIn = async (course: string, who: string, o: Fresh = {}): Promise<Seat | null> => mapSeat(await view("seat", [course, who.toLowerCase()], o));
export const readSubmission = async (id: string, o: Fresh = {}): Promise<Submission | null> => mapSubmission(await view("submission", [id], o));
export const readStats = async (o: Fresh = {}): Promise<Stats> => mapStats(await view("stats", [], o));
export const readCredit = async (address: string, o: Fresh = {}): Promise<bigint> => BigInt(mapCredit(await view("credit", [address.toLowerCase()], o)));
export const readRules = async (): Promise<Record<string, unknown>> => asRow(await view("rules", []));

export const readCourses = async (offset: number, limit = PAGE, o: Fresh = {}): Promise<Paged<Course>> => clocked(mapPage(await view("courses", [offset, limit], o), mapCourse));
export const readCoursesOf = async (who: string, offset: number, limit = PAGE, o: Fresh = {}): Promise<Paged<Course>> =>
  clocked(mapPage(await view("courses_of", [who.toLowerCase(), offset, limit], o), mapCourse));
export const readSeatsOf = async (course: string, offset: number, limit = PAGE, o: Fresh = {}): Promise<Paged<Seat>> => mapPage(await view("enrollments_of", [course, offset, limit], o), mapSeat);
export const readSeatsBy = async (who: string, offset: number, limit = PAGE, o: Fresh = {}): Promise<Paged<Seat>> => mapPage(await view("enrollments_by", [who.toLowerCase(), offset, limit], o), mapSeat);
export const readSubmissionsOf = async (seat: string, offset: number, limit = PAGE, o: Fresh = {}): Promise<Paged<Submission>> =>
  mapPage(await view("submissions_of", [seat, offset, limit], o), mapSubmission);

/** The newest `count` rows of a paged view (at most one page), oldest first. */
export async function newest<T>(read: (offset: number, limit: number) => Promise<Paged<T>>, count = PAGE): Promise<Paged<T>> {
  const head = await read(0, 1);
  if (head.total <= 1) return head;
  const n = Math.min(count, PAGE, head.total);
  return read(head.total - n, n);
}

/** Every submission of a seat, oldest first (a seat has at most eight). */
export const readAllSubmissions = async (seat: string, o: Fresh = {}): Promise<Submission[]> => (await readSubmissionsOf(seat, 0, PAGE, o)).rows;

// ---- writes --------------------------------------------------------------------------------------

export type Call = { fn: string; args: Arg[]; value?: bigint; label: string; judged?: boolean; stake?: string };

export async function write(call: Call): Promise<string> {
  const signer = getSigner();
  if (!signer) throw new Error("Connect a wallet first.");
  const chainId = await getChainId(signer.provider);
  if (chainId !== CHAIN_ID) throw new Error(`Your wallet is on ${chainName(chainId)}. Switch it to GenLayer Studio (chain 61999) before signing.`);
  const client = createClient({ chain: studio, account: signer.address as Address, provider: signer.provider });
  // Studio v0.123: the fee quote goes with every call (lib/fees.ts). The wallet shows it on top of any value.
  const fees = await quoteFees(client);
  const hash = await client.writeContract({ address: contractAddress() as Address, functionName: call.fn, args: call.args as never, value: call.value ?? 0n, fees } as never);
  if (typeof hash !== "string" || !hash.startsWith("0x")) throw new Error("The wallet returned no transaction hash.");
  return hash;
}

export async function txStatus(hash: string): Promise<DecodedTx> {
  const tx = await withRetry(() => rpc<RawTx | null>("eth_getTransactionByHash", [hash]), { tries: 2, bucket: "eth", ownBudget: true });
  return decodeTx(tx);
}

/** The contract's refusal in a sentence, or "" when the transaction did what it was asked. */
export function failureOf(s: DecodedTx | null): string {
  if (!s) return "";
  if (s.undetermined) return "The validators did not reach a majority, so nothing was stored and no money moved. Sending the same call again is safe.";
  if (s.status === "CANCELED") return "The network cancelled the transaction. Nothing was stored.";
  if (s.result && s.result.ok === false) return sentence(str(s.result.reason));
  if (s.exec === "ERROR") {
    const m = /\[(?:EXPECTED|EXTERNAL|TRANSIENT|LLM_ERROR)\]\s*([^"}\n]+)/.exec(s.message || "");
    return m ? sentence(m[1]) : "The contract refused the call. Nothing was stored.";
  }
  if (s.applied === false) return "The validators did not accept this transaction. Nothing was stored.";
  return "";
}

/** Which tag the refusal carried: EXPECTED (a rule), EXTERNAL (the page), TRANSIENT, LLM_ERROR. */
export function refusalTag(s: DecodedTx | null): string {
  const m = /\[(EXPECTED|EXTERNAL|TRANSIENT|LLM_ERROR)\]/.exec(s?.message || "");
  return m ? m[1] : "";
}

// ---- balances and the faucet ---------------------------------------------------------------------

export async function balanceOf(address: string): Promise<bigint> {
  const hex = await withRetry(() => rpc<string>("eth_getBalance", [address, "latest"]), { tries: 3, bucket: "eth", ownBudget: true });
  return BigInt(hex || "0x0");
}

export async function faucet(address: string, opts: { stillWanted?: () => boolean } = {}): Promise<bigint> {
  let account: string;
  try {
    account = getAddress(address);
  } catch {
    throw new Error("That is not a valid 0x address, so the faucet was not asked.");
  }
  const before = await balanceOf(account).catch(() => {
    throw new Error("Could not read this wallet's balance from Studio, so the faucet was not asked. Try again in a few seconds.");
  });
  let sent = false;
  for (let i = 0; i < 3 && !sent; i++) {
    await waitForCooldown("gen");
    try {
      // `amount` is wei as a JS number; Studio credits only a checksummed address.
      await rpc("sim_fundAccount", { account_address: account, amount: 10e18 });
      sent = true;
    } catch (e) {
      noteFailure(e, Date.now(), "gen");
      if (i === 2) throw new Error(FAUCET_REFUSED);
      await sleep(10_000);
    }
  }
  const started = Date.now();
  while (Date.now() - started < 60_000) {
    await sleep(2000);
    if (opts.stillWanted && !opts.stillWanted()) throw new Error("The faucet wait ended: the wallet switched accounts.");
    try {
      const now = await balanceOf(account);
      if (now !== before) return now;
    } catch {
      /* a dropped poll is not a failed faucet */
    }
  }
  throw new Error("The faucet did not credit the account within 60 s. Try again.");
}

export const txUrl = (hash: string) => `${EXPLORER_URL}/tx/${hash}`;
export const addressUrl = (address: string) => `${EXPLORER_URL}/address/${address}`;
