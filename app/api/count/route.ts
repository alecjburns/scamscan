import { NextResponse } from "next/server";
import { getPublicScanCount } from "@/lib/usage";

export const runtime = "nodejs";

/** Public scan counter for the homepage. Aggregate number only; cached at the
 * edge for 5 minutes so counter traffic never touches Redis per-visitor. */
export async function GET() {
  const count = await getPublicScanCount();
  return NextResponse.json(
    { count },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
