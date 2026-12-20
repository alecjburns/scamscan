import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { bumpFunnel, FUNNEL_EVENTS, FunnelEvent } from "@/lib/usage";

export const runtime = "nodejs";

const ALLOWED = new Set<string>(FUNNEL_EVENTS);

/** Funnel beacon: one allow-listed event name per call, counted per day.
 * Nothing else is read or stored. */
export async function POST(req: NextRequest) {
  let body: unknown = null;
  try { body = await req.json(); } catch { /* sendBeacon may race */ }
  const e = (body as { e?: unknown } | null)?.e;
  if (typeof e === "string" && ALLOWED.has(e)) after(() => bumpFunnel(e as FunnelEvent));
  return new NextResponse(null, { status: 204 });
}
