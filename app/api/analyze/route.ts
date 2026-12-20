import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { assess } from "@/lib/analyze";
import { applyExtractedContacts, mergeContacts } from "@/lib/extract";
import { CLASSIFIER_SYSTEM, parseSignals, sanitizeSignals } from "@/lib/prompt";
import { detectQuickCheck } from "@/lib/quick";
import { encodeShareToken } from "@/lib/share";
import { Signals, UserInput } from "@/lib/types";
import { bumpDurableScan, checkLimits, recordRejection, recordScan } from "@/lib/usage";
import { recordPatterns } from "@/lib/intel";

export const runtime = "nodejs";
export const maxDuration = 30;

const MODEL = process.env.SCAMSCAN_MODEL ?? "claude-haiku-4-5";
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? "" });

const LIMIT_MESSAGES: Record<string, string> = {
  perIp: "Too many scans from your connection — please wait a minute and try again.",
  global: "ScamScan is busy right now — please try again in a minute.",
  dailyCap: "ScamScan has reached its daily scan limit — please come back tomorrow.",
};

const str = (v: unknown, max = 300) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;

type ScanImage = { media_type: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; data: string };

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
// ~2.7M base64 chars ≈ 2MB binary — comfortably under Vercel's 4.5MB body cap
// and keeps Anthropic vision-token cost per scan bounded.
const MAX_IMAGE_B64 = 2_700_000;

function sanitizeImage(raw: unknown): ScanImage | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.media_type !== "string" || !IMAGE_TYPES.has(r.media_type)) return null;
  if (typeof r.data !== "string") return null;
  const data = r.data.replace(/\s/g, "");
  if (!data || data.length > MAX_IMAGE_B64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return null;
  return { media_type: r.media_type as ScanImage["media_type"], data };
}

const MAX_IMAGES = 3;
// Combined budget across all screenshots — stays under Vercel's 4.5MB body cap.
const MAX_TOTAL_IMAGE_B64 = 3_400_000;

function sanitizeInput(raw: unknown): { input: UserInput; images: ScanImage[] } | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const rawImages = Array.isArray(r.images) ? r.images : r.image ? [r.image] : [];
  const images: ScanImage[] = [];
  let imageBudget = MAX_TOTAL_IMAGE_B64;
  for (const candidate of rawImages.slice(0, MAX_IMAGES)) {
    const img = sanitizeImage(candidate);
    if (!img || img.data.length > imageBudget) continue;
    imageBudget -= img.data.length;
    images.push(img);
  }
  const message = str(r.message, 6000) ?? "";
  if (!message && images.length === 0) return null;

  const input: UserInput = { message };
  if (images.length) input.hasImage = true;
  if (["linkedin", "email", "whatsapp", "sms", "marketplace", "other"].includes(r.contactSource as string))
    input.contactSource = r.contactSource as UserInput["contactSource"];
  input.claimedCompany = str(r.claimedCompany);
  input.email = str(r.email);
  input.applicationLink = str(r.applicationLink, 2000);
  input.companyWebsite = str(r.companyWebsite);
  if (["yes", "no", "unknown"].includes(r.leftPlatform as string))
    input.leftPlatform = r.leftPlatform as UserInput["leftPlatform"];
  if (["none", "money", "id", "both"].includes(r.harmDone as string))
    input.harmDone = r.harmDone as UserInput["harmDone"];

  if (r.linkedin && typeof r.linkedin === "object") {
    const li = r.linkedin as Record<string, unknown>;
    const linkedin: NonNullable<UserInput["linkedin"]> = {};
    if (["none", "premium", "verified", "unknown"].includes(li.verification as string))
      linkedin.verification = li.verification as NonNullable<UserInput["linkedin"]>["verification"];
    linkedin.profileEmployer = str(li.profileEmployer);
    const ynu = ["yes", "no", "unknown"];
    if (ynu.includes(li.hasPosts as string))
      linkedin.hasPosts = li.hasPosts as "yes" | "no" | "unknown";
    if (["none", "few", "some", "many", "unknown"].includes(li.postEngagement as string))
      linkedin.postEngagement = li.postEngagement as NonNullable<UserInput["linkedin"]>["postEngagement"];
    if (ynu.includes(li.mutualConnections as string))
      linkedin.mutualConnections = li.mutualConnections as "yes" | "no" | "unknown";
    if (Object.values(linkedin).some((v) => v !== undefined)) input.linkedin = linkedin;
  }
  return { input, images };
}

/** The ScamScan browser extension calls this endpoint from its popup. Same
 * rate limits apply; only extension origins get CORS headers. */
function corsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  // Chrome/Edge extension ids, and Firefox per-install UUIDs.
  if (!/^(chrome-extension:\/\/[a-p]{32}|moz-extension:\/\/[0-9a-f-]{36})$/.test(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function POST(req: NextRequest) {
  const res = await handleScan(req);
  for (const [k, v] of Object.entries(corsHeaders(req))) res.headers.set(k, v);
  return res;
}

async function handleScan(req: NextRequest) {
  const started = Date.now();

  let body: unknown;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid JSON body" }, { status: 400 }); }

  const parsed = sanitizeInput(body);
  if (!parsed)
    return NextResponse.json({ error: "message or screenshot required" }, { status: 400 });
  const { images } = parsed;
  let enriched = applyExtractedContacts(parsed.input);

  // Rate-limit only after validation so junk POSTs don't burn the budget.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  // Anonymous client-bucket fingerprint for limiter debugging (never the IP).
  const ipHash = createHash("sha256").update(ip).digest("hex").slice(0, 8);
  const limited = await checkLimits(ip);
  if (limited) {
    recordRejection(limited);
    return NextResponse.json(
      { error: LIMIT_MESSAGES[limited] },
      { status: 429, headers: { "x-scamscan-bucket": ipHash } }
    );
  }

  // Quick check: a paste that is only links / email addresses / phone numbers
  // (no sentence, no screenshots) gets lookups only — no classifier call.
  // Deliberately after checkLimits, so it still counts against every limit.
  const quick = images.length === 0 ? detectQuickCheck(enriched.message) : null;
  if (quick) {
    enriched = mergeContacts(enriched, quick.emails, quick.links);
    if (quick.phones.length) enriched.phones = quick.phones;
  }

  let signals: Signals = quick ? { quickCheck: true } : { classifierFailed: true };
  const classifierUsed = !quick && Boolean(process.env.ANTHROPIC_API_KEY);
  let classifierError: string | null = null;

  if (classifierUsed) {
    const userContent: Anthropic.ContentBlockParam[] = [];
    for (const img of images)
      userContent.push({
        type: "image",
        source: { type: "base64", media_type: img.media_type, data: img.data },
      });
    userContent.push({
      type: "text",
      text: enriched.message || "(no typed text — read the conversation from the screenshots)",
    });

    const attempt = async () => {
      const msg = await anthropic.messages.create(
        {
          model: MODEL,
          max_tokens: 600,
          system: [
            {
              type: "text",
              text: CLASSIFIER_SYSTEM,
              cache_control: { type: "ephemeral" },
            },
          ],
          messages: [{ role: "user", content: userContent }],
        },
        { timeout: 18_000, maxRetries: 0 }
      );
      const text = msg.content
        .filter((b): b is Extract<typeof b, { type: "text" }> => b.type === "text")
        .map((b) => b.text)
        .join("");
      return sanitizeSignals(parseSignals(text));
    };

    // One retry only for transient overload/timeouts — never on auth/bad-request.
    for (let i = 0; i < 2; i++) {
      try {
        signals = await attempt();
        classifierError = null;
        break;
      } catch (err) {
        const e = err as {
          status?: number;
          message?: string;
          error?: { type?: string; error?: { type?: string } };
          name?: string;
        };
        const status = e.status;
        const msg = (e.message || "").toLowerCase();
        const transient =
          status === 429 ||
          status === 529 ||
          status === 500 ||
          status === 503 ||
          e.name === "APIConnectionTimeoutError" ||
          msg.includes("timeout") ||
          msg.includes("overloaded");
        classifierError = [
          status ? `status=${status}` : null,
          e.error?.error?.type || e.error?.type || null,
          (e.message || "classifier_error").slice(0, 160),
        ]
          .filter(Boolean)
          .join(" ");
        signals = { classifierFailed: true };
        if (i === 0 && transient) await new Promise((r) => setTimeout(r, 400));
        else break;
      }
    }
  }

  // Contacts the classifier read out of a screenshot feed the domain checks
  // exactly like typed fields (already format-validated in sanitizeSignals).
  enriched = mergeContacts(enriched, signals.extractedEmails ?? [], signals.extractedLinks ?? []);

  const report = await assess(enriched, signals);
  const durationMs = Date.now() - started;
  const classifierFailed = Boolean(signals.classifierFailed);
  recordScan({ riskLevel: report.risk_level, classifierUsed, classifierFailed, durationMs });
  after(() =>
    bumpDurableScan({
      riskLevel: report.risk_level,
      classifierFailed,
      imageUsed: images.length > 0,
    })
  );
  // Anonymous patterns only (scam type, red-flag ids, domains) from risky
  // scans — never message text, addresses, numbers or names. See lib/intel.ts.
  after(() =>
    recordPatterns(report, {
      emails: [enriched.email, ...(enriched.extraEmails ?? [])].filter((x): x is string => Boolean(x)),
      links: [enriched.applicationLink, ...(enriched.extraLinks ?? [])].filter((x): x is string => Boolean(x)),
    })
  );
  console.log(
    JSON.stringify({
      evt: "scamscan_scan",
      ts: new Date().toISOString(),
      risk: report.risk_level,
      confidence: report.confidence,
      linkedin: report.is_linkedin,
      source: enriched.contactSource ?? null,
      scenario: report.scenario ?? null,
      quickCheck: Boolean(quick),
      ipHash,
      image: images.length,
      classifierUsed,
      classifierFailed,
      classifierError,
      model: classifierUsed ? MODEL : null,
      durationMs,
    })
  );

  let share_token: string | undefined;
  try {
    share_token = encodeShareToken(report);
  } catch {
    /* sharing is optional */
  }

  return NextResponse.json(
    { ...report, share_token },
    { headers: { "x-scamscan-bucket": ipHash } }
  );
}
