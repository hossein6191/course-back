// GET /api/view?fn=study&args=["P7"]: one read-only view of the register, read by the site's server so
// that a visitor's browser never meets Studio's limit of about 30 contract reads a minute. Answers are
// shared through the CDN for a few seconds; a request carrying `t` or `v` skips that shared copy.

import { VIEW_FNS, viewOnServer, type Arg } from "@/lib/chain";

export const runtime = "nodejs";
export const maxDuration = 60;

const ARG_LIMIT = 4;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const fn = url.searchParams.get("fn") || "";
  if (!VIEW_FNS.has(fn)) return Response.json({ error: "unknown view" }, { status: 404 });
  let args: Arg[];
  try {
    const parsed: unknown = JSON.parse(url.searchParams.get("args") || "[]");
    if (!Array.isArray(parsed) || parsed.length > ARG_LIMIT || !parsed.every((a) => (typeof a === "string" && a.length <= 80) || Number.isSafeInteger(a)))
      throw new Error("bad args");
    args = parsed as Arg[];
  } catch {
    return Response.json({ error: "bad args" }, { status: 400 });
  }
  try {
    const body = await viewOnServer(fn, args);
    return new Response(body, {
      headers: { "content-type": "application/json", "cache-control": "public, max-age=0, s-maxage=4, stale-while-revalidate=10" },
    });
  } catch {
    return Response.json({ error: "studio did not answer" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
