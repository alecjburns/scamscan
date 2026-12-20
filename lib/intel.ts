/**
 * Scam intelligence. Two tiers, matching the privacy policy:
 *
 * 1. Automatic, anonymous patterns from risky scans (some_concerns and up):
 *    scam type, red-flag ids and the website/email domains involved, kept as
 *    monthly counts. Never message text, never email addresses, phone numbers
 *    or names, never anything about the person scanning.
 * 2. Opt-in sharing: when the user ticks "share these details", the sender's
 *    email addresses, phone numbers, links, claimed company, the name they
 *    used and the flagged phrases are kept for up to 12 months, marked as
 *    user-reported and unverified.
 */
import { Report } from "./types";
import { WEBMAIL_DOMAINS, NEUTRAL_PLATFORMS, CHAT_APP_DOMAINS } from "./webmail";
import { redisCmd, redisWindowLimited, usingDurableLimits } from "./usage";

const MONTH_TTL_S = 400 * 86_400;
const SHARED_KEY = "scamscan:intel:shared";
const SHARED_MAX = 5000;
const SHARED_KEEP_MS = 365 * 86_400_000;
const RISKY = new Set(["some_concerns", "high_risk", "critical_risk"]);

const month = (d = new Date()) => d.toISOString().slice(0, 7);

export function hostOf(raw: string): string | null {
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const h = u.hostname.toLowerCase().replace(/^www\./, "");
    return /^[a-z0-9.-]{3,253}$/.test(h) && h.includes(".") ? h : null;
  } catch {
    return null;
  }
}

/** Domains worth counting: not free webmail, not big neutral platforms. */
export function interestingDomains(emails: string[], links: string[]): string[] {
  const out = new Set<string>();
  for (const e of emails) {
    const d = e.split("@")[1]?.toLowerCase().trim();
    if (d && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) out.add(d);
  }
  for (const l of links) {
    const h = hostOf(l);
    if (h) out.add(h);
  }
  return [...out]
    .filter((d) => !WEBMAIL_DOMAINS.has(d) && !NEUTRAL_PLATFORMS.has(d) && !CHAT_APP_DOMAINS.has(d))
    .slice(0, 10);
}

/** Finding ids without the domain some of them carry, so they group. */
export function flagBase(id: string): string {
  return id.replace(/_[a-z0-9-]+(\.[a-z0-9-]+)+$/i, "");
}

async function hincr(key: string, field: string) {
  await redisCmd("HINCRBY", key, field.slice(0, 200), 1);
  await redisCmd("EXPIRE", key, MONTH_TTL_S);
}

/** Tier 1. Call from after(); failures are logged, never user-visible. */
export async function recordPatterns(
  report: Report,
  contacts: { emails: string[]; links: string[] }
): Promise<void> {
  if (!usingDurableLimits || !RISKY.has(report.risk_level)) return;
  const m = month();
  try {
    await hincr(`scamscan:intel:${m}:scenario`, `${report.scenario ?? "other"}:${report.risk_level}`);
    for (const f of new Set(report.findings.concerning.map((f) => flagBase(f.id))))
      await hincr(`scamscan:intel:${m}:flags`, f);
    for (const d of interestingDomains(contacts.emails, contacts.links))
      await hincr(`scamscan:intel:${m}:domains`, d);
  } catch (err) {
    console.error(JSON.stringify({ evt: "scamscan_intel_error", error: String(err).slice(0, 200) }));
  }
}

// ---- Tier 2: opt-in sharing ----

export type SharedDetails = {
  emails: string[];
  phones: string[];
  links: string[];
  company?: string;
  senderName?: string;
};

const clean = (s: unknown, max: number) =>
  typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";

/** Strict validation of what the browser sends — formats only, small caps. */
export function sanitizeShared(raw: Record<string, unknown>): SharedDetails {
  const list = (v: unknown, max: number, re: RegExp, len: number) =>
    (Array.isArray(v) ? v : [])
      .map((x) => clean(x, len))
      .filter((x) => x && re.test(x))
      .slice(0, max);
  const out: SharedDetails = {
    emails: list(raw.emails, 5, /^[^\s@]{1,64}@[a-z0-9.-]+\.[a-z]{2,}$/i, 120).map((e) => e.toLowerCase()),
    phones: list(raw.phones, 5, /^\+?[\d\s().-]{8,22}$/, 22).map((p) => p.replace(/\s+/g, " ")),
    links: list(raw.links, 5, /^(https?:\/\/)?[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i, 300),
  };
  const company = clean(raw.company, 80).replace(/[^\p{L}\p{N} &.,'()-]/gu, "");
  const senderName = clean(raw.senderName, 60).replace(/[^\p{L}\p{N} .,'-]/gu, "");
  if (company) out.company = company;
  if (senderName) out.senderName = senderName;
  return out;
}

/** Short quoted phrases the classifier flagged, taken from the signed report
 * (not from the browser), e.g. “no interview needed”. */
export function flaggedPhrases(report: Report): string[] {
  const out: string[] = [];
  for (const f of report.findings.concerning) {
    for (const m of f.explanation.matchAll(/[“"]([^”"]{4,160})[”"]/g)) {
      const p = m[1].trim();
      if (!/\.[a-z]{2,}$/i.test(p) && !out.includes(p)) out.push(p);
    }
  }
  return out.slice(0, 8);
}

export async function shareLimited(ipHash: string): Promise<boolean> {
  if (!usingDurableLimits) return false;
  if (await redisWindowLimited(`scamscan:intel:ip:${ipHash}`, 5)) return true;
  const key = `scamscan:intel:shared_day:${new Date().toISOString().slice(0, 10)}`;
  const n = Number(await redisCmd("INCR", key));
  if (n === 1) await redisCmd("EXPIRE", key, 2 * 86_400);
  return n > 300;
}

export async function storeShared(report: Report, d: SharedDetails): Promise<void> {
  if (!usingDurableLimits) return;
  const now = Date.now();
  const entry = {
    at: new Date(now).toISOString(),
    scenario: report.scenario ?? "other",
    risk: report.risk_level,
    flags: [...new Set(report.findings.concerning.map((f) => flagBase(f.id)))].slice(0, 12),
    phrases: flaggedPhrases(report),
    ...d,
    status: "user-reported, unverified",
  };
  await redisCmd("ZADD", SHARED_KEY, now, JSON.stringify(entry));
  await redisCmd("ZREMRANGEBYSCORE", SHARED_KEY, 0, now - SHARED_KEEP_MS);
  await redisCmd("ZREMRANGEBYRANK", SHARED_KEY, 0, -(SHARED_MAX + 1));
  const m = month();
  for (const e of d.emails) await hincr(`scamscan:intel:${m}:shared_emails`, e);
  for (const p of d.phones) await hincr(`scamscan:intel:${m}:shared_phones`, p.replace(/[^\d+]/g, ""));
  for (const l of d.links) {
    const h = hostOf(l);
    if (h) await hincr(`scamscan:intel:${m}:shared_domains`, h);
  }
  if (d.company) await hincr(`scamscan:intel:${m}:shared_companies`, d.company.toLowerCase());
  if (d.senderName) await hincr(`scamscan:intel:${m}:shared_names`, d.senderName.toLowerCase());
}

// ---- Owner's view ----

function pairs(h: unknown, limit: number): Array<[string, number]> {
  if (!Array.isArray(h)) return [];
  const out: Array<[string, number]> = [];
  for (let i = 0; i + 1 < h.length; i += 2) out.push([String(h[i]), Number(h[i + 1])]);
  return out.sort((a, b) => b[1] - a[1]).slice(0, limit);
}

export async function getIntel(months = 3): Promise<Record<string, unknown> | null> {
  if (!usingDurableLimits) return null;
  const ms: string[] = [];
  const d = new Date();
  for (let i = 0; i < Math.min(12, Math.max(1, months)); i++) {
    ms.push(month(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1))));
  }
  const sum = async (suffix: string, limit = 50) => {
    const totals = new Map<string, number>();
    for (const m of ms)
      for (const [k, v] of pairs(await redisCmd("HGETALL", `scamscan:intel:${m}:${suffix}`), 1000))
        totals.set(k, (totals.get(k) ?? 0) + v);
    return [...totals].sort((a, b) => b[1] - a[1]).slice(0, limit);
  };
  const recent = ((await redisCmd("ZREVRANGE", SHARED_KEY, 0, 99)) as string[] | null) ?? [];
  return {
    months: ms,
    scenarios: await sum("scenario"),
    redFlags: await sum("flags"),
    domains: await sum("domains", 100),
    shared: {
      total: Number((await redisCmd("ZCARD", SHARED_KEY)) ?? 0),
      emails: await sum("shared_emails"),
      phones: await sum("shared_phones"),
      domains: await sum("shared_domains"),
      companies: await sum("shared_companies"),
      names: await sum("shared_names"),
      recent: recent.map((r) => {
        try {
          return JSON.parse(r);
        } catch {
          return null;
        }
      }).filter(Boolean),
    },
  };
}
