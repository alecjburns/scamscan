import { Finding } from "./types";
import { CHAT_APP_DOMAINS } from "./webmail";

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
            threatEntries: urls.slice(0, 8).map((url) => ({ url })),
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
  /** Post-redirect URLs that landed on a different site, for downstream domain checks. */
  resolvedLinks: string[];
};

const MAX_LINKS = 4;
const list = (hosts: string[]) => hosts.map((h) => `"${h}"`).join(", ");

/** Checks every link (primary first), reporting one finding per problem type
 * so several bad links don't multiply into extra "strong" signals. */
export async function inspectLinks(input: {
  applicationLink?: string;
  extraLinks?: string[];
}): Promise<LinkForensics> {
  const out: LinkForensics = { override: [], strong: [], soft: [], checks: [], resolvedLinks: [] };
  const links = [...new Set(
    [input.applicationLink, ...(input.extraLinks ?? [])]
      .map((l) => l?.trim())
      .filter((l): l is string => Boolean(l && hostOf(l)))
  )].slice(0, MAX_LINKS);

  if (links.length === 0) return out;
  out.checks.push(
    links.length > 1
      ? `Link destination checks on ${links.length} links (shorteners, redirects, blocklists)`
      : "Link destination checks (shorteners, redirects, blocklists)"
  );

  const punycode: string[] = [], shorteners: string[] = [], redirects: string[] = [];
  const urls: string[] = [...links];

  const resolved = await Promise.all(links.map((l) => finalUrl(l)));
  links.forEach((link, i) => {
    const host = hostOf(link)!;
    if (host.split(".").some((label) => label.startsWith("xn--"))) punycode.push(host);
    if (SHORTENER_DOMAINS.has(registrable(host))) shorteners.push(registrable(host));
    const end = resolved[i];
    // Chat-app links (wa.me → api.whatsapp.com) redirect by design; they're
    // scored as an off-platform move instead.
    const isChat = CHAT_APP_DOMAINS.has(host) || CHAT_APP_DOMAINS.has(registrable(host));
    if (end && end !== link && !isChat) {
      const endHost = hostOf(end);
      if (endHost && registrable(endHost) !== registrable(host)) {
        out.resolvedLinks.push(end);
        redirects.push(`"${host}" silently forwards to a different site ("${endHost}")`);
        urls.push(end);
      }
    }
  });

  if (punycode.length)
    out.strong.push({
      id: "link_punycode",
      explanation: `The link uses a punycode domain (${list(punycode)}) — a technique for making a fake domain look like a real one.`,
    });
  if (shorteners.length)
    out.soft.push({
      id: "link_shortener",
      explanation: `The link goes through a URL shortener (${list([...new Set(shorteners)])}), which hides the real destination. Legitimate recruiters rarely need one.`,
    });
  if (redirects.length)
    out.strong.push({
      id: "link_redirects_elsewhere",
      explanation: `The link ${redirects.join("; the link ")}.`,
    });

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
