// The browser's side of the demo sponsor: its status and asking it to open a demo course. Every answer is
// checked before it is believed.

import { sentence } from "./format.ts";
import { asRow, str } from "./parse.ts";
import { LANGS, type DemoSet } from "./demo-script.ts";

export type DemoStatus = { online: boolean; reason: string; sponsor: string; demos: DemoSet };

const HASH = /^0x[0-9a-fA-F]{64}$/;

function mapDemos(raw: unknown): DemoSet {
  const r = asRow(raw);
  const out: DemoSet = {};
  for (const l of LANGS) if (/^C[1-9]\d*$/.test(str(r[l]))) out[l] = str(r[l]);
  return out;
}

export function mapDemoStatus(raw: unknown): DemoStatus {
  const b = asRow(raw);
  return {
    online: b.online === true,
    reason: str(b.reason),
    sponsor: /^0x[0-9a-f]{40}$/.test(str(b.sponsor).toLowerCase()) ? str(b.sponsor).toLowerCase() : "",
    demos: mapDemos(b.demos),
  };
}

export async function readDemoStatus(): Promise<DemoStatus> {
  try {
    const res = await fetch("/api/demo/status", { cache: "no-store" });
    return mapDemoStatus(await res.json());
  } catch {
    return { online: false, reason: "the site's server did not answer", sponsor: "", demos: {} };
  }
}

export type OpenAnswer = { ok: true; hashes: string[]; demos: DemoSet; note: string } | { ok: false; reason: string; retryAfter: number };

export async function openDemo(): Promise<OpenAnswer> {
  try {
    const res = await fetch("/api/demo/open", { method: "POST", cache: "no-store" });
    const a = asRow(await res.json());
    if (a.ok === true) {
      const hashes = Array.isArray(a.hashes) ? a.hashes.map(String).filter((h) => HASH.test(h)) : [];
      return { ok: true, hashes, demos: mapDemos(a.demos), note: str(a.note) };
    }
    return { ok: false, reason: sentence(str(a.reason, "the demo sponsor did not answer")), retryAfter: Number(a.retryAfter) || 0 };
  } catch {
    return { ok: false, reason: "The site's server did not answer. Try again in a minute.", retryAfter: 0 };
  }
}
