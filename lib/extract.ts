import { CHAT_APP_DOMAINS, NEUTRAL_PLATFORMS } from "./webmail";

/** Pull emails/URLs out of pasted recruiter text so users don't re-type them. */

const EMAIL_RE =
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;

// http(s) links and bare domains that look intentional (www. or path).
const URL_RE =
  /\b(?:https?:\/\/|www\.)[^\s<>"'{}|\\^`[\]]+/gi;

// Links written without a scheme: "gov-rebate-claims.com/start", "is.gd/x8Tq2".
// Limited to endings seen in real links, and lowercase only, so abbreviations,
// file names and missing spaces ("today.Please") aren't mistaken for domains.
const BARE_URL_RE =
  /(?<![\w@./-])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|net|org|info|biz|co|uk|us|eu|io|app|dev|me|ly|gd|gy|cc|ru|cn|de|fr|xyz|top|shop|store|online|site|club|vip|live|life|click|link|support|help|services|page|website|space|fun|icu|cyou|buzz|win|work|pro|cloud|digital|finance|money|cash|bond|sbs|cfd|today|world|center|email)(?![\w-]|\.[a-z])(?:\/[^\s<>"'{}|\\^`[\]]*)?/g;

function cleanUrl(raw: string): string {
  let u = raw.replace(/[),.;:!?'"]+$/g, "");
  if (u.toLowerCase().startsWith("www.")) u = `https://${u}`;
  return u.slice(0, 2000);
}

export function extractContactsFromMessage(message: string): {
  emails: string[];
  links: string[];
} {
  const emails = [...new Set((message.match(EMAIL_RE) ?? []).map((e) => e.toLowerCase()))].slice(
    0,
    5
  );
  const links = [
    ...new Set(
      [
        ...(message.match(URL_RE) ?? []),
        ...(message.replace(URL_RE, " ").replace(EMAIL_RE, " ").match(BARE_URL_RE) ?? []).map((u) => `https://${u}`),
      ]
        .map(cleanUrl)
        .filter(Boolean)
    ),
  ].slice(0, 5);
  return { emails, links };
}

const MAX_EXTRA = 4;

/** Merge more contacts into the input: the first fills a missing primary
 * email/link, the rest go to extraEmails/extraLinks (deduped, capped). */
export function mergeContacts<T extends {
  email?: string;
  applicationLink?: string;
  extraEmails?: string[];
  extraLinks?: string[];
}>(input: T, emails: string[], links: string[]): T {
  const next = { ...input };
  const merge = (primary: string | undefined, current: string[] | undefined, found: string[]) => {
    const all = [...(current ?? []), ...found];
    let p = primary;
    if (!p && all.length) p = all.shift();
    const key = (x: string) => x.trim().toLowerCase();
    const seen = new Set(p ? [key(p)] : []);
    const extras = all.filter((x) => !seen.has(key(x)) && seen.add(key(x))).slice(0, MAX_EXTRA);
    return { p, extras: extras.length ? extras : undefined };
  };
  const e = merge(next.email, next.extraEmails, emails);
  next.email = e.p;
  next.extraEmails = e.extras;
  const l = merge(next.applicationLink, next.extraLinks, links);
  next.applicationLink = l.p;
  next.extraLinks = l.extras;
  return next;
}

/** Fill missing email/link on the input from the pasted message body, and keep
 * every other contact in it so each one gets checked too. */
export function applyExtractedContacts<T extends {
  message: string;
  email?: string;
  applicationLink?: string;
  extraEmails?: string[];
  extraLinks?: string[];
}>(input: T): T {
  const { emails, links } = extractContactsFromMessage(input.message);
  // Prefer a real application link as primary over chat/scheduling links.
  const incidental = (l: string) => {
    try {
      const host = new URL(l).hostname.replace(/^www\./, "");
      const reg = host.split(".").slice(-2).join(".");
      return CHAT_APP_DOMAINS.has(host) || CHAT_APP_DOMAINS.has(reg) || NEUTRAL_PLATFORMS.has(reg);
    } catch {
      return false;
    }
  };
  const ordered = [...links.filter((l) => !incidental(l)), ...links.filter(incidental)];
  return mergeContacts(input, emails, ordered);
}
