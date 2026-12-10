// The contract's views answer JSON strings. These turn them into typed rows, forgivingly: a missing field
// becomes its empty value, never an exception, and an address is always lowercase.

export type Outcome = "pass" | "fail" | "unclear";
export type SeatStatus = "enrolled" | "pending" | "passed" | "failed" | "lapsed";

export type Course = {
  id: string;
  sponsor: string;
  title: string;
  question: string;
  ideas: string[];
  deposit: string;
  reward: string;
  seats: number;
  enrolled: number;
  seatsLeft: number;
  pool: string;
  openedAt: number;
  closesAt: number;
  status: "open" | "closed";
  running: boolean;
  closable: boolean;
  passed: number;
  failed: number;
  lapsed: number;
  now: number;
};

export type Seat = {
  id: string;
  course: string;
  learner: string;
  status: SeatStatus;
  fails: number;
  failsLeft: number;
  submissions: number;
  submissionsLeft: number;
  current: string;
  at: number;
  settledAt: number;
};

export type Submission = {
  id: string;
  seat: string;
  text: string;
  mask: string;
  outcome: Outcome;
  at: number;
  appealEnd: number;
  state: "pending" | "settled";
  mayAppeal: string;
  appellant: string;
  reason: string;
  stake: string;
  appealMask: string;
  appealOutcome: Outcome | "";
  appealResult: "upheld" | "overturned" | "";
  stakeTo: string;
  final: Outcome | "";
  settledBy: "immediate" | "window" | "waived" | "appeal" | "";
  settledAt: number;
};

export type Paged<T> = { total: number; offset: number; rows: T[]; now: number };

export type Stats = {
  courses: number;
  seats: number;
  submissions: number;
  passed: number;
  failedAttempts: number;
  failed: number;
  lapsed: number;
  unclear: number;
  appeals: number;
  overturned: number;
  held: string;
  rewardsPaid: string;
  balanceOwed: string;
};

type Row = Record<string, unknown>;

export function asRow(raw: unknown): Row {
  if (typeof raw === "string") {
    try {
      const v = JSON.parse(raw);
      return v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Row) : {};
}

export const str = (v: unknown, fallback = ""): string => (v === undefined || v === null ? fallback : String(v));
export const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const atto = (v: unknown) => (/^\d+$/.test(str(v)) ? str(v) : "0");
const low = (v: unknown) => str(v).toLowerCase();
const OUTCOMES: Outcome[] = ["pass", "fail", "unclear"];
const SEATS: SeatStatus[] = ["enrolled", "pending", "passed", "failed", "lapsed"];
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(str(v) as T) ? (str(v) as T) : fallback);
const maybe = <T extends string>(v: unknown, list: readonly T[]): T | "" => (list.includes(str(v) as T) ? (str(v) as T) : "");

export function mapCourse(raw: unknown): Course | null {
  const r = asRow(raw);
  if (!r.course || r.error) return null;
  return {
    id: str(r.course),
    sponsor: low(r.sponsor),
    title: str(r.title),
    question: str(r.question),
    ideas: Array.isArray(r.key_ideas) ? r.key_ideas.map(String) : [],
    deposit: atto(r.deposit),
    reward: atto(r.reward),
    seats: num(r.seats),
    enrolled: num(r.enrolled),
    seatsLeft: num(r.seats_left),
    pool: atto(r.pool),
    openedAt: num(r.opened_at),
    closesAt: num(r.closes_at),
    status: str(r.status) === "closed" ? "closed" : "open",
    running: r.running === true,
    closable: r.closable === true,
    passed: num(r.passed),
    failed: num(r.failed),
    lapsed: num(r.lapsed),
    now: num(r.now) > 0 ? num(r.now) : 0,
  };
}

export function mapSeat(raw: unknown): Seat | null {
  const r = asRow(raw);
  if (!r.enrollment || r.error || !r.course) return null;
  return {
    id: str(r.enrollment),
    course: str(r.course),
    learner: low(r.learner),
    status: oneOf(r.status, SEATS, "enrolled"),
    fails: num(r.fails),
    failsLeft: num(r.fails_left),
    submissions: num(r.submissions),
    submissionsLeft: num(r.submissions_left),
    current: str(r.current),
    at: num(r.at),
    settledAt: num(r.settled_at),
  };
}

export function mapSubmission(raw: unknown): Submission | null {
  const r = asRow(raw);
  if (!r.submission || r.error) return null;
  const result = str(r.appeal_result);
  return {
    id: str(r.submission),
    seat: str(r.enrollment),
    text: str(r.text),
    mask: str(r.mask),
    outcome: oneOf(r.outcome, OUTCOMES, "unclear"),
    at: num(r.at),
    appealEnd: num(r.appeal_end),
    state: str(r.state) === "pending" ? "pending" : "settled",
    mayAppeal: str(r.may_appeal),
    appellant: low(r.appellant),
    reason: str(r.reason),
    stake: atto(r.stake),
    appealMask: str(r.appeal_mask),
    appealOutcome: maybe(r.appeal_outcome, OUTCOMES),
    appealResult: result === "upheld" || result === "overturned" ? result : "",
    stakeTo: low(r.stake_to),
    final: maybe(r.final, OUTCOMES),
    settledBy: (["immediate", "window", "waived", "appeal"] as const).find((x) => x === str(r.settled_by)) ?? "",
    settledAt: num(r.settled_at),
  };
}

export function mapPage<T>(raw: unknown, map: (row: unknown) => T | null): Paged<T> {
  const r = asRow(raw);
  const rows = Array.isArray(r.rows) ? (r.rows.map(map).filter(Boolean) as T[]) : [];
  return { total: num(r.total), offset: num(r.offset), rows, now: num(r.now) };
}

export function mapStats(raw: unknown): Stats {
  const r = asRow(raw);
  return {
    courses: num(r.courses),
    seats: num(r.enrollments),
    submissions: num(r.submissions),
    passed: num(r.passed),
    failedAttempts: num(r.failed_attempts),
    failed: num(r.failed),
    lapsed: num(r.lapsed),
    unclear: num(r.unclear),
    appeals: num(r.appeals),
    overturned: num(r.overturned),
    held: atto(r.held),
    rewardsPaid: atto(r.rewards_paid),
    balanceOwed: atto(r.balance_owed),
  };
}

export const mapCredit = (raw: unknown): string => atto(asRow(raw).credit);

/** One letter per key idea (C covered, M missing, U unclear), then "-" and Y/N/U for a contradiction. */
export function readMask(mask: string, ideas: number): { ideas: ("C" | "M" | "U")[]; contra: "Y" | "N" | "U" } | null {
  const m = String(mask || "");
  if (m.length !== ideas + 2 || m[ideas] !== "-") return null;
  const letters = m.slice(0, ideas).split("");
  if (!letters.every((x) => x === "C" || x === "M" || x === "U")) return null;
  const c = m[ideas + 1];
  if (c !== "Y" && c !== "N" && c !== "U") return null;
  return { ideas: letters as ("C" | "M" | "U")[], contra: c };
}
