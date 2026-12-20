import { createHash } from "node:crypto";
import { NextRequest, NextResponse, after } from "next/server";
import { decodeShareToken } from "@/lib/share";
import { sanitizeShared, shareLimited, storeShared } from "@/lib/intel";
import { redisCmd, usingDurableLimits } from "@/lib/usage";

/** Opt-in: the user chose to share the scammer's details from a risky result.
 * The verdict comes from the signed share token (so it can't be faked);
 * the details are format-checked, capped and stored as "user-reported,
 * unverified". Each result can be shared once. */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }
  if (!usingDurableLimits) return NextResponse.json({ error: "sharing is unavailable" }, { status: 503 });

  const token = typeof body.token === "string" ? body.token : "";
  const shared = decodeShareToken(token);
  const risky = shared && ["some_concerns", "high_risk", "critical_risk"].includes(shared.report.risk_level);
  if (!shared || !risky) return NextResponse.json({ error: "this result can't be shared" }, { status: 400 });

  const details = sanitizeShared(body);
  if (!details.emails.length && !details.phones.length && !details.links.length && !details.company && !details.senderName) {
    return NextResponse.json({ error: "nothing to share" }, { status: 400 });
  }

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const ipHash = createHash("sha256").update(`intel:${ip}`).digest("hex").slice(0, 16);
  try {
    if (await shareLimited(ipHash)) {
      return NextResponse.json({ error: "Too many reports — please try again later." }, { status: 429 });
    }
    const once = createHash("sha256").update(token).digest("hex").slice(0, 32);
    const first = await redisCmd("SET", `scamscan:intel:once:${once}`, 1, "NX", "EX", 31 * 86_400);
    if (first === null) return NextResponse.json({ ok: true, duplicate: true });
  } catch {
    return NextResponse.json({ error: "sharing is unavailable" }, { status: 503 });
  }
  after(() => storeShared(shared.report, details).catch((err) =>
    console.error(JSON.stringify({ evt: "scamscan_intel_share_error", error: String(err).slice(0, 200) }))
  ));
  return NextResponse.json({ ok: true });
}
