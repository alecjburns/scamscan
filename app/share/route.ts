import { NextRequest, NextResponse } from "next/server";

/** Fallback for "Share to ScamScan" when the service worker isn't running yet:
 * keeps the shared text (screenshots need the service worker) and opens the
 * scan form with it filled in. The shared text isn't saved. */
export async function POST(req: NextRequest) {
  const qs = new URLSearchParams();
  try {
    const form = await req.formData();
    for (const key of ["title", "text", "url"]) {
      const v = form.get(key);
      if (typeof v === "string" && v.trim()) qs.set(key, v.slice(0, 6000));
    }
  } catch {
    /* empty or malformed share */
  }
  const q = qs.toString();
  return NextResponse.redirect(new URL(q ? `/?${q}` : "/", req.url), 303);
}

export function GET(req: NextRequest) {
  return NextResponse.redirect(new URL("/", req.url), 307);
}
