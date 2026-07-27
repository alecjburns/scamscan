import { Finding } from "./types";

/** Deeper link checks: shorteners, punycode homoglyphs, redirect chains, and
 * (when GOOGLE_SAFE_BROWSING_KEY is set) Google Safe Browsing. All network
 * calls are tightly time-boxed and fail open — a hung URL never blocks a scan. */

const SHORTENER_DOMAINS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rebrand.ly",
  "tiny.cc", "rb.gy", "shorturl.at", "t.ly", "ow.ly", "buff.ly", "s.id",
  "shorte.st", "bl.ink", "soo.gd", "v.gd", "qr.ae", "lnkd.in",
]);

function hostOf(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function registrable(host: string): string {
  const parts = host.split(".").filter(Boolean);
  return parts.length <= 2 ? host : parts.slice(-2).join(".");
}

/** Refuse to fetch anything that could reach internal infrastructure. */
function isFetchableHost(host: string): boolean {
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal"))
    return false;
  // IPv4 literal in private/reserved ranges, or any IPv6 literal.
  if (host.includes(":")) return false;
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254))
      return false;
  }
  return true;
}

/** Follow up to `maxHops` redirects reading only Location headers (never bodies). */
async function finalUrl(start: string, maxHops = 3): Promise<string | null> {
  let current = start;
  for (let hop = 0; hop < maxHops; hop++) {
    const host = hostOf(current);
    if (!host || !isFetchableHost(host)) return hop === 0 ? null : current;
    let res: Response;
    try {
      res = await fetch(current, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(3500),
      });
    } catch {
      return hop === 0 ? null : current;
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return current;
      try {
        current = new URL(loc, current).toString();
      } catch {
        return current;
      }
      continue;
    }
    return current;
  }
  return current;
}

async function safeBrowsingHit(urls: string[]): Promise<string | null> {
  const key = process.env.GOOGLE_SAFE_BROWSING_KEY;
  if (!key || urls.length === 0) return null;
  try {
    const res = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(3000),
        body: JSON.stringify({
          client: { clientId: "scamscan", clientVersion: "1.0" },
          threatInfo: {
            threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
            platformTypes: ["ANY_PLATFORM"],
            threatEntryTypes: ["URL"],
            threatEntries: urls.slice(0, 5).map((url) => ({ url })),
          },
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { matches?: Array<{ threat?: { url?: string } }> };
    return data.matches?.[0]?.threat?.url ?? null;
  } catch {
    return null;
  }
}

export type LinkForensics = {
  /** Critical-level: a URL is on Google's Safe Browsing blocklist. */
  override: Finding[];
  /** Strong signals: punycode host, redirect landing on a different domain. */
  strong: Finding[];
  /** Soft signals: URL shorteners hiding the destination. */
  soft: Finding[];
  checks: string[];
  /** Post-redirect URL for the application link, for downstream domain checks. */
  resolvedLink?: string;
};

export async function inspectLinks(input: {
  applicationLink?: string;
  email?: string;
}): Promise<LinkForensics> {
  const out: LinkForensics = { override: [], strong: [], soft: [], checks: [] };
  const link = input.applicationLink?.trim();
  const urls: string[] = [];
  if (link && hostOf(link)) urls.push(link);

  if (urls.length === 0) return out;
  out.checks.push("Link destination checks (shorteners, redirects, blocklists)");

  const host = hostOf(link!)!;

  if (host.split(".").some((label) => label.startsWith("xn--"))) {
    out.strong.push({
      id: "link_punycode",
      explanation: `The link uses a punycode domain ("${host}") — a technique for making a fake domain look like a real one.`,
    });
  }

  const isShortener = SHORTENER_DOMAINS.has(registrable(host));
  if (isShortener) {
    out.soft.push({
      id: "link_shortener",
      explanation: `The link goes through a URL shortener ("${registrable(host)}"), which hides the real destination. Legitimate recruiters rarely need one.`,
    });
  }

  // Follow redirects when the destination is hidden or potentially hopping.
  const resolved = await finalUrl(link!);
  if (resolved && resolved !== link) {
    const endHost = hostOf(resolved);
    if (endHost && registrable(endHost) !== registrable(host)) {
      out.resolvedLink = resolved;
      out.strong.push({
        id: "link_redirects_elsewhere",
        explanation: `The link "${host}" silently forwards to a different site ("${endHost}").`,
      });
      urls.push(resolved);
    }
  }

  const badUrl = await safeBrowsingHit(urls);
  if (badUrl) {
    const badHost = hostOf(badUrl) ?? badUrl;
    out.override.push({
      id: "override_safebrowsing",
      explanation: `The link (${badHost}) is on Google's Safe Browsing blocklist for phishing or malware.`,
    });
  }

  return out;
}
