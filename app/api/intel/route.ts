import { NextRequest, NextResponse } from "next/server";
import { getIntel } from "@/lib/intel";

export const runtime = "nodejs";

// Collected scam patterns and opt-in reports. Same protection as /api/stats.
export async function GET(req: NextRequest) {
  const token = process.env.SCAMSCAN_STATS_TOKEN;
  if (!token) return NextResponse.json({ error: "not found" }, { status: 404 });
  const provided = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (provided !== token) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const months = Number(req.nextUrl.searchParams.get("months") ?? 3) || 3;
  const data = await getIntel(months);
  if (!data) return NextResponse.json({ error: "storage not configured" }, { status: 503 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
