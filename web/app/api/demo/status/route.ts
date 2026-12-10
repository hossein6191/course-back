// GET /api/demo/status: whether the demo sponsor can act now, the public address it derives from DEMO_KEY, and
// its live demo courses ({en: "C3", fa: "C4"}), or exactly why not: "no key set", "the key set is not a 0x
// private key of 64 hex characters", Studio's RPC not answering, or a sponsor with too little GEN. The key is never
// echoed.

import { demoStatusNow } from "@/lib/demo-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return Response.json(await demoStatusNow(), { headers: { "cache-control": "no-store" } });
}
