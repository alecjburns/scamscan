// Rate limiting + usage counters — primary Anthropic spend guard.
// Prefer Upstash Redis (shared across all Vercel isolates). Without it,
// counters are in-memory per instance and are NOT a hard budget guarantee.
//
// Never stores message content; IPs only live in rolling window keys.

const WINDOW_MS = 60_000;

function envInt(name: string, fallback: number, min = 1): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n >= min ? Math.floor(n) : fallback;
}

const ON_VERCEL = process.env.VERCEL === "1";
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/$/, "");
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
export const usingDurableLimits = Boolean(UPSTASH_URL && UPSTASH_TOKEN);

// Tight defaults. On Vercel without Redis, go even tighter (emergency mode).
const EMERGENCY = ON_VERCEL && !usingDurableLimits;
const IP_PER_MINUTE = envInt(
  "SCAMSCAN_IP_PER_MINUTE",
  EMERGENCY ? 2 : 3
);
const GLOBAL_PER_MINUTE = envInt(
  "SCAMSCAN_GLOBAL_PER_MINUTE",
  EMERGENCY ? 3 : 5
);
const DAILY_CAP = envInt(
  "SCAMSCAN_DAILY_CAP",
  EMERGENCY ? 80 : 150
);

// When Redis is configured, never fall open to looser in-memory limits.
const FAIL_CLOSED_ON_REDIS_ERROR =
  usingDurableLimits || process.env.SCAMSCAN_FAIL_CLOSED_LIMITS === "1";

if (EMERGENCY && typeof console !== "undefined") {
  console.error(
    JSON.stringify({
      evt: "scamscan_limit_warning",
      msg: "Running on Vercel without Upstash — rate limits are per-instance only. Set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN immediately to protect Anthropic spend.",
      ipPerMinute: IP_PER_MINUTE,
      globalPerMinute: GLOBAL_PER_MINUTE,
      dailyCap: DAILY_CAP,
    })
  );
}

export async function redisCmd(...args: (string | number)[]): Promise<unknown> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) throw new Error("redis not configured");
  const path = args.map((a) => encodeURIComponent(String(a))).join("/");
  const r = await fetch(`${UPSTASH_URL}/${path}`, {
    headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
    cache: "no-store",
    signal: AbortSignal.timeout(2500),
  });
  if (!r.ok) throw new Error(`upstash ${r.status}`);
  const data = (await r.json()) as { result: unknown };
  return data.result;
}

// --- in-memory fallback ---
const ipHits = new Map<string, number[]>();
let globalHits: number[] = [];
let capDay = "", capCount = 0;

function memoryIpLimited(ip: string, now: number): boolean {
  const recent = (ipHits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  if (ipHits.size > 10_000) ipHits.clear();
  ipHits.set(ip, recent);
  return recent.length > IP_PER_MINUTE;
}

function memoryGlobalLimited(now: number): boolean {
  globalHits = globalHits.filter((t) => now - t < WINDOW_MS);
  globalHits.push(now);
  return globalHits.length > GLOBAL_PER_MINUTE;
}

function memoryDailyCap(now: Date): boolean {
  const today = now.toDateString();
  if (today !== capDay) {
    capDay = today;
    capCount = 0;
  }
  return ++capCount > DAILY_CAP;
}

export async function redisWindowLimited(key: string, max: number): Promise<boolean> {
  const n = Number(await redisCmd("INCR", key));
  if (n === 1) await redisCmd("PEXPIRE", key, WINDOW_MS);
  else if (n > max) {
    // Self-heal: if a past PEXPIRE call failed, the key has no TTL and would
    // block forever. Re-arm the expiry but still reject this request —
    // never reset-and-allow, or a sustained flood would sail through.
    const ttl = Number(await redisCmd("PTTL", key));
    if (ttl === -1) await redisCmd("PEXPIRE", key, WINDOW_MS);
  }
  return n > max;
}

async function redisDailyCap(): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const key = `scamscan:day:${day}`;
  const n = Number(await redisCmd("INCR", key));
  if (n === 1) await redisCmd("EXPIRE", key, 90_000); // ~25h
  return n > DAILY_CAP;
}

export type RejectionKind = "perIp" | "global" | "dailyCap";

/** Returns which limit tripped, or null if allowed. */
export async function checkLimits(ip: string): Promise<RejectionKind | null> {
  const now = Date.now();

  if (usingDurableLimits) {
    try {
      if (await redisWindowLimited(`scamscan:ip:${ip}`, IP_PER_MINUTE)) return "perIp";
      if (await redisWindowLimited("scamscan:global", GLOBAL_PER_MINUTE)) return "global";
      if (await redisDailyCap()) return "dailyCap";
      return null;
    } catch (err) {
      console.error(
        JSON.stringify({
          evt: "scamscan_redis_limit_error",
          error: String(err).slice(0, 200),
          failClosed: FAIL_CLOSED_ON_REDIS_ERROR,
        })
      );
      // Never fall open to weaker per-instance limits when Redis was supposed
      // to be the spend guard.
      if (FAIL_CLOSED_ON_REDIS_ERROR) return "global";
    }
  }

  if (memoryIpLimited(ip, now)) return "perIp";
  if (memoryGlobalLimited(now)) return "global";
  if (memoryDailyCap(new Date(now))) return "dailyCap";
  return null;
}

/** Sync helpers kept for offline acceptance tests (memory path only). */
export function ipLimited(ip: string, now = Date.now()): boolean {
  return memoryIpLimited(ip, now);
}
export function globalLimited(now = Date.now()): boolean {
  return memoryGlobalLimited(now);
}

// --- durable counters (Upstash) ---
// Aggregate counts only — never message content, never IPs.

const day = () => new Date().toISOString().slice(0, 10);
const DAY_KEY_TTL_S = 40 * 86_400;

async function bumpKey(key: string, ttlS?: number): Promise<void> {
  const n = Number(await redisCmd("INCR", key));
  if (n === 1 && ttlS) await redisCmd("EXPIRE", key, ttlS);
}

/** Persist scan counters across deploys/instances. Call from `after()` —
 * failures are logged and swallowed, never user-visible. */
export async function bumpDurableScan(r: {
  riskLevel: string;
  classifierFailed: boolean;
  imageUsed: boolean;
}): Promise<void> {
  if (!usingDurableLimits) return;
  const d = day();
  try {
    await bumpKey("scamscan:stats:total");
    await bumpKey(`scamscan:stats:${d}:scans`, DAY_KEY_TTL_S);
    await bumpKey(`scamscan:stats:${d}:risk:${r.riskLevel}`, DAY_KEY_TTL_S);
    if (r.classifierFailed) await bumpKey(`scamscan:stats:${d}:clf_failed`, DAY_KEY_TTL_S);
    if (r.imageUsed) await bumpKey(`scamscan:stats:${d}:image`, DAY_KEY_TTL_S);
  } catch (err) {
    console.error(JSON.stringify({ evt: "scamscan_durable_stats_error", error: String(err).slice(0, 200) }));
  }
}

export async function bumpDurableFeedback(useful: "up" | "down"): Promise<void> {
  if (!usingDurableLimits) return;
  try {
    await bumpKey("scamscan:stats:feedback:total");
    await bumpKey(`scamscan:stats:${day()}:feedback:${useful}`, DAY_KEY_TTL_S);
  } catch (err) {
    console.error(JSON.stringify({ evt: "scamscan_durable_stats_error", error: String(err).slice(0, 200) }));
  }
}

/** Keep every written feedback note (newest first). The 5000-entry trim only
 * exists to stop a bot flooding the list — organic notes will never hit it. */
export async function recordFeedbackNote(entry: {
  useful: "up" | "down";
  risk: string | null;
  note: string;
}): Promise<void> {
  if (!usingDurableLimits || !entry.note) return;
  try {
    await redisCmd(
      "LPUSH",
      "scamscan:stats:feedback:notes",
      JSON.stringify({ ts: new Date().toISOString(), ...entry })
    );
    await redisCmd("LTRIM", "scamscan:stats:feedback:notes", 0, 4999);
  } catch (err) {
    console.error(JSON.stringify({ evt: "scamscan_durable_stats_error", error: String(err).slice(0, 200) }));
  }
}

/** Public homepage counter. Starts at PUBLIC_COUNT_BASE (pre-counter scans per
 * Anthropic usage) and self-calibrates: the first call snapshots the current
 * Redis total as a baseline, then every scan after that increments the public
 * number. Returns null without Redis so the UI can simply hide the counter. */
// 512 pre-counter scans (per Anthropic usage) plus 523 further scans the owner
// confirmed ran without being counted (added 20 Dec 2026).
const PUBLIC_COUNT_BASE = 512 + 523;

export async function getPublicScanCount(): Promise<number | null> {
  if (!usingDurableLimits) return null;
  try {
    const total = Number((await redisCmd("GET", "scamscan:stats:total")) ?? 0);
    const baselineRaw = await redisCmd("GET", "scamscan:stats:public_baseline");
    let baseline = baselineRaw === null || baselineRaw === undefined ? null : Number(baselineRaw);
    if (baseline === null) {
      await redisCmd("SET", "scamscan:stats:public_baseline", total, "NX");
      baseline = total;
    }
    return PUBLIC_COUNT_BASE + Math.max(0, total - baseline);
  } catch {
    return null;
  }
}

/** First-party page-view counters (replaces paid Vercel Analytics).
 * Aggregate-only: daily views, daily uniques via HyperLogLog of salted IP
 * hashes (no per-visitor records), and referrer/path tallies in hashes. */
export async function bumpDurablePageview(v: {
  path: string;
  referrerHost: string | null;
  ipDayHash: string;
}): Promise<void> {
  if (!usingDurableLimits) return;
  const d = day();
  try {
    await bumpKey(`scamscan:stats:${d}:views`, DAY_KEY_TTL_S);
    await redisCmd("PFADD", `scamscan:stats:${d}:uniq`, v.ipDayHash);
    await redisCmd("EXPIRE", `scamscan:stats:${d}:uniq`, DAY_KEY_TTL_S);
    await redisCmd("HINCRBY", `scamscan:stats:${d}:paths`, v.path, 1);
    await redisCmd("EXPIRE", `scamscan:stats:${d}:paths`, DAY_KEY_TTL_S);
    if (v.referrerHost) {
      await redisCmd("HINCRBY", `scamscan:stats:${d}:refs`, v.referrerHost, 1);
      await redisCmd("EXPIRE", `scamscan:stats:${d}:refs`, DAY_KEY_TTL_S);
    }
  } catch (err) {
    console.error(JSON.stringify({ evt: "scamscan_durable_stats_error", error: String(err).slice(0, 200) }));
  }
}

/** Steps a visitor takes on the scan page, counted per day so we can see
 * where people drop off. Event names only — never content or identifiers. */
export const FUNNEL_EVENTS = [
  "start_typing", "paste_button", "attach_image", "example_opened",
  "scan_clicked", "scan_error", "rate_limited", "follow_up_scan",
  "report_copied", "share_in", "install_prompt", "installed", "embed_view", "details_shared",
] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

export async function bumpFunnel(event: FunnelEvent): Promise<void> {
  if (!usingDurableLimits) return;
  const key = `scamscan:stats:${day()}:funnel`;
  try {
    await redisCmd("HINCRBY", key, event, 1);
    await redisCmd("EXPIRE", key, DAY_KEY_TTL_S);
  } catch (err) {
    console.error(JSON.stringify({ evt: "scamscan_funnel_error", error: String(err).slice(0, 200) }));
  }
}

function topEntries(h: unknown, limit = 10): Record<string, number> {
  // Upstash returns HGETALL as a flat [field, value, field, value] array.
  if (!Array.isArray(h)) return {};
  const pairs: Array<[string, number]> = [];
  for (let i = 0; i + 1 < h.length; i += 2)
    pairs.push([String(h[i]), Number(h[i + 1])]);
  pairs.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(pairs.slice(0, limit));
}

async function trafficForDay(d: string): Promise<Record<string, unknown>> {
  const views = Number((await redisCmd("GET", `scamscan:stats:${d}:views`)) ?? 0);
  const uniques = Number((await redisCmd("PFCOUNT", `scamscan:stats:${d}:uniq`)) ?? 0);
  const paths = topEntries(await redisCmd("HGETALL", `scamscan:stats:${d}:paths`));
  const referrers = topEntries(await redisCmd("HGETALL", `scamscan:stats:${d}:refs`));
  const funnel = topEntries(await redisCmd("HGETALL", `scamscan:stats:${d}:funnel`), 50);
  return { views, uniqueVisitors: uniques, topPages: paths, topReferrers: referrers, funnel };
}

const RISK_LEVELS = [
  "insufficient_evidence", "low_apparent_risk", "some_concerns", "high_risk", "critical_risk",
];

/** All-time + today + yesterday counters from Redis (null without Upstash). */
export async function getDurableStats(): Promise<Record<string, unknown> | null> {
  if (!usingDurableLimits) return null;
  const today = day();
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const dayKeys = (d: string) => [
    `scamscan:stats:${d}:scans`,
    `scamscan:stats:${d}:clf_failed`,
    `scamscan:stats:${d}:image`,
    `scamscan:stats:${d}:feedback:up`,
    `scamscan:stats:${d}:feedback:down`,
    ...RISK_LEVELS.map((l) => `scamscan:stats:${d}:risk:${l}`),
  ];
  try {
    const noteCount = Number((await redisCmd("LLEN", "scamscan:stats:feedback:notes")) ?? 0);
    const rawNotes = (await redisCmd(
      "LRANGE", "scamscan:stats:feedback:notes", 0, 49
    )) as string[] | null;
    const feedbackNotes = (rawNotes ?? [])
      .map((s) => {
        try { return JSON.parse(s) as Record<string, unknown>; } catch { return null; }
      })
      .filter(Boolean);

    const keys = ["scamscan:stats:total", ...dayKeys(today), ...dayKeys(yesterday)];
    const vals = (await redisCmd("MGET", ...keys)) as Array<string | null>;
    const num = (i: number) => Number(vals[i] ?? 0);
    const readDay = (offset: number) => ({
      scans: num(offset),
      classifierFailures: num(offset + 1),
      imageScans: num(offset + 2),
      feedback: { up: num(offset + 3), down: num(offset + 4) },
      byRiskLevel: Object.fromEntries(RISK_LEVELS.map((l, j) => [l, num(offset + 5 + j)])),
    });
    return {
      totalScansAllTime: num(0),
      feedbackNotes: { total: noteCount, recent: feedbackNotes },
      today: { date: today, ...readDay(1), traffic: await trafficForDay(today) },
      yesterday: {
        date: yesterday,
        ...readDay(1 + dayKeys(today).length),
        traffic: await trafficForDay(yesterday),
      },
    };
  } catch (err) {
    console.error(JSON.stringify({ evt: "scamscan_durable_stats_error", error: String(err).slice(0, 200) }));
    return null;
  }
}

const stats = {
  startedAt: new Date().toISOString(),
  scans: 0,
  classifierCalls: 0,
  classifierFailures: 0,
  feedback: { up: 0, down: 0 },
  rejected: { perIp: 0, global: 0, dailyCap: 0 } as Record<RejectionKind, number>,
  byRiskLevel: {} as Record<string, number>,
  totalDurationMs: 0,
};

export function recordRejection(kind: RejectionKind) {
  stats.rejected[kind]++;
}

export function recordScan(r: {
  riskLevel: string;
  classifierUsed: boolean;
  classifierFailed: boolean;
  durationMs: number;
}) {
  stats.scans++;
  if (r.classifierUsed) stats.classifierCalls++;
  if (r.classifierFailed) stats.classifierFailures++;
  stats.byRiskLevel[r.riskLevel] = (stats.byRiskLevel[r.riskLevel] ?? 0) + 1;
  stats.totalDurationMs += r.durationMs;
}

export function recordFeedback(useful: "up" | "down") {
  stats.feedback[useful]++;
}

/** Live Redis diagnostics for the stats endpoint — shows exactly why scans
 * would be failing closed (bad credentials, stuck counter, etc.). */
async function redisHealth(): Promise<Record<string, unknown>> {
  if (!usingDurableLimits) return { configured: false };
  try {
    const pong = await redisCmd("PING");
    const globalCount = Number((await redisCmd("GET", "scamscan:global")) ?? 0);
    const globalTtlMs = Number(await redisCmd("PTTL", "scamscan:global"));
    // Exercise the exact INCR/PEXPIRE/PTTL sequence the rate limiter uses.
    // Healthy: n1=1, pexpire=1, ttlMs≈60000, n2=2.
    const k = `scamscan:diag:${Date.now()}`;
    const n1 = Number(await redisCmd("INCR", k));
    const pexpire = Number(await redisCmd("PEXPIRE", k, WINDOW_MS));
    const ttlMs = Number(await redisCmd("PTTL", k));
    const n2 = Number(await redisCmd("INCR", k));
    await redisCmd("DEL", k);
    return {
      configured: true,
      ok: pong === "PONG",
      globalCount,
      globalTtlMs,
      windowTest: { n1, pexpire, ttlMs, n2 },
    };
  } catch (err) {
    return { configured: true, ok: false, error: String(err).slice(0, 300) };
  }
}

export async function getStats() {
  return {
    redis: await redisHealth(),
    durable: await getDurableStats(),
    startedAt: stats.startedAt,
    scans: stats.scans,
    classifierCalls: stats.classifierCalls,
    classifierFailures: stats.classifierFailures,
    feedback: { ...stats.feedback },
    rejected: { ...stats.rejected },
    byRiskLevel: { ...stats.byRiskLevel },
    avgDurationMs: stats.scans ? Math.round(stats.totalDurationMs / stats.scans) : 0,
    limits: {
      ipPerMinute: IP_PER_MINUTE,
      globalPerMinute: GLOBAL_PER_MINUTE,
      dailyCap: DAILY_CAP,
      durable: usingDurableLimits,
      emergencyNoRedis: EMERGENCY,
      onVercel: ON_VERCEL,
    },
    scansLeftToday: usingDurableLimits ? null : Math.max(0, DAILY_CAP - capCount),
    note: usingDurableLimits
      ? "Limits are backed by Upstash Redis (shared across instances)."
      : EMERGENCY
        ? "CRITICAL: Vercel without Upstash — limits are per-instance only (emergency tighter caps active). Add UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN."
        : "In-memory, per-instance; set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN for durable limits.",
  };
}
