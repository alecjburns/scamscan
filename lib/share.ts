import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { Report } from "./types";

/** Signed, expiring, self-contained share tokens for scan reports.
 * The whole report is compressed into the token — nothing is stored server-side.
 * The HMAC stops anyone from forging a "ScamScan said it's fine" link. */

const SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function secret(): Buffer {
  const configured = process.env.SCAMSCAN_SHARE_SECRET;
  if (configured) return createHash("sha256").update(configured).digest();
  // Stable across serverless instances without extra config; set
  // SCAMSCAN_SHARE_SECRET to decouple share links from key rotation.
  return createHash("sha256")
    .update(`scamscan-share:${process.env.ANTHROPIC_API_KEY ?? "dev"}`)
    .digest();
}

const b64url = (b: Buffer) => b.toString("base64url");

export type SharedReport = {
  report: Report;
  createdAt: number;
};

export function encodeShareToken(report: Report): string {
  const payload = deflateRawSync(
    Buffer.from(JSON.stringify({ report, createdAt: Date.now() } satisfies SharedReport))
  );
  const sig = createHmac("sha256", secret()).update(payload).digest().subarray(0, 16);
  return `${b64url(payload)}.${b64url(sig)}`;
}

export function decodeShareToken(token: string): SharedReport | null {
  try {
    const [payloadPart, sigPart] = token.split(".");
    if (!payloadPart || !sigPart || token.length > 20_000) return null;
    const payload = Buffer.from(payloadPart, "base64url");
    const sig = Buffer.from(sigPart, "base64url");
    const expected = createHmac("sha256", secret()).update(payload).digest().subarray(0, 16);
    if (sig.length !== expected.length || !timingSafeEqual(sig, expected)) return null;
    const parsed = JSON.parse(inflateRawSync(payload).toString()) as SharedReport;
    if (!parsed?.report?.risk_level || typeof parsed.createdAt !== "number") return null;
    if (Date.now() - parsed.createdAt > SHARE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}
