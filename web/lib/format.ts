// Small formatters with no React and no network in them, so node runs them in tests/unit.

export const GEN = 10n ** 18n;

/** "1.25 GEN": up to four decimals, trailing zeros dropped. Accepts atto as a bigint or a decimal string. */
export function gen(atto: bigint | string | number, decimals = 4): string {
  let v: bigint;
  try {
    v = typeof atto === "bigint" ? atto : BigInt(String(atto || "0"));
  } catch {
    v = 0n;
  }
  const neg = v < 0n;
  if (neg) v = -v;
  const whole = v / GEN;
  const frac = (v % GEN).toString().padStart(18, "0").slice(0, decimals).replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""} GEN`;
}

/** GEN typed by a person ("0.5", "2") as atto; null when it is not a plain positive amount. */
export function parseGen(text: string): bigint | null {
  const t = text.trim();
  if (!/^\d{1,6}(\.\d{1,18})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  const v = BigInt(w) * GEN + BigInt((f + "0".repeat(18)).slice(0, 18));
  return v > 0n ? v : null;
}

export const short = (a: string) => (a && a.length > 12 ? a.slice(0, 6) + "…" + a.slice(-4) : a);

/** A fingerprint shown in two halves, so a reader can compare its ends. */
export const shortHash = (h: string) => (h && h.length > 20 ? h.slice(0, 12) + "…" + h.slice(-4) : h);

/** "27 Nov 2026" from unix seconds, in UTC (the chain's clock is UTC). */
export function day(sec: number): string {
  if (!sec || sec < 0) return "";
  return new Date(sec * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "14:05 UTC" from unix seconds. */
export function clock(sec: number): string {
  if (!sec || sec < 0) return "";
  return new Date(sec * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
}

/** "3 h 12 min", "4 min 05 s", "40 s": a span of seconds as a person says it. */
export function span(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${String(r).padStart(2, "0")} s`;
  return `${r} s`;
}

/** The first letter up and a full stop at the end: the contract's reasons read as sentences. */
export function sentence(text: string): string {
  const t = String(text || "").trim();
  if (!t) return "";
  const s = t[0].toUpperCase() + t.slice(1);
  return /[.!?]$/.test(s) ? s : s + ".";
}

/** An id as typed or linked ("c12", " C12 ") made canonical for its letter; "" when it is not one. */
export function parseId(raw: string, letter: "C" | "E" | "S"): string {
  const t = String(raw || "").trim().toUpperCase();
  return new RegExp(`^${letter}[1-9]\\d{0,8}$`).test(t) ? t : "";
}

export const isAddress = (a: string) => /^0x[0-9a-fA-F]{40}$/.test(a);
