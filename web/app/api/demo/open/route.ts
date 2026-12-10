// POST /api/demo/open: opens the next missing demo course (a deposit when the sponsor needs credit, then
// open_course with the fixed words of lib/demo-script.ts). Takes no body: nothing a visitor sends is signed.

import { openStep } from "@/lib/demo-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST() {
  const answer = await openStep();
  return Response.json(answer.body, { status: answer.status, headers: { "cache-control": "no-store" } });
}
