import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { bumpDurablePageview } from "@/lib/usage";

export const runtime = "nodejs";

/** Page-view beacon. Aggregate counters only — the IP is hashed with the
 * current date (so hashes can't be correlated across days) and fed to a
 * HyperLogLog; no per-visitor record ever exists. */

const KNOWN_PATHS = new Set([
  "/", "/privacy", "/terms", "/methodology", "/contact", "/insights",
  "/insights/task-scam", "/insights/whatsapp-switch", "/insights/fake-careers",
  "/r",
]);

function normalizePath(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.length > 200) return null;
  const path = raw.split(/[?#]/)[0];
  if (path.startsWith("/r/")) return "/r";
  if (KNOWN_PATHS.has(path)) return path;
  // Any guide page, without trusting arbitrary input as a key.
  if (/^\/insights\/[a-z0-9-]{1,60}$/.test(path)) return path;
  if (path === "/embed" || path === "/partners") return path;
  return "/other";
}

function referrerHost(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/^www\./, "").slice(0, 60);
    // Self-referrals aren't acquisition data.
    if (!host || host === "getscamscan.com" || host.endsWith("scamscan-five.vercel.app")) return null;
    return host;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  let body: unknown = null;
  try { body = await req.json(); } catch { /* sendBeacon may race */ }
  const r = (body ?? {}) as Record<string, unknown>;

  const path = normalizePath(r.path);
  if (!path) return new NextResponse(null, { status: 204 });

  const ref = referrerHost(r.ref);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const dayStamp = new Date().toISOString().slice(0, 10);
  const ipDayHash = createHash("sha256").update(`${ip}:${dayStamp}`).digest("hex").slice(0, 16);

  after(() => bumpDurablePageview({ path, referrerHost: ref, ipDayHash }));
  return new NextResponse(null, { status: 204 });
}
