/** Detects pastes that are only a link, email address, or phone number (or a
 * handful of them) with no real sentence — those get a lookups-only "quick
 * check" with no wording-classifier call. */

const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"'{}|\\^`[\]]+/gi;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
// Bare domains with an optional path: "paypa1-login.com/verify".
const BARE_DOMAIN_RE = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}(?:\/[^\s<>"'{}|\\^`[\]]*)?/gi;
// Phone-ish runs: optional +, digits with spaces, dots, dashes, brackets.
const PHONE_RE = /(?:\+|\b00)?\(?\d[\d\s().-]{5,}\d\b/g;

/** Labels people commonly paste alongside a contact ("Link:", "From:"). */
const FILLER = new Set([
  "link", "links", "url", "website", "site", "email", "e-mail", "mail", "address", "phone",
  "number", "tel", "mobile", "from", "sender", "and", "or", "text", "sms", "call", "is",
  "this", "it", "the", "a", "an", "check", "please", "pls", "who", "whose", "safe", "scam",
]);

const MAX_ITEMS = 5;
const MAX_LENGTH = 600;

export type QuickCheckTargets = { links: string[]; emails: string[]; phones: string[] };

const withScheme = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
const trimPunct = (u: string) => u.replace(/[),.;:!?'"]+$/g, "");

export function detectQuickCheck(message: string): QuickCheckTargets | null {
  const text = message.trim();
  if (!text || text.length > MAX_LENGTH) return null;

  let rest = text;
  const take = (re: RegExp) => {
    const found: string[] = [];
    rest = rest.replace(re, (m) => {
      found.push(m);
      return " ";
    });
    return found;
  };

  const emails = take(EMAIL_RE).map((e) => e.toLowerCase());
  const links = take(URL_RE).map((u) => withScheme(trimPunct(u)));
  const bare = take(BARE_DOMAIN_RE)
    .map(trimPunct)
    // "e.g" / "i.e" and other short abbreviations are not domains.
    .filter((d) => /\.[a-z]{2,24}(?:\/|$)/i.test(d) && d.split("/")[0].length >= 4)
    .map(withScheme);
  const phones = take(PHONE_RE)
    .map((p) => p.trim())
    .filter((p) => {
      const digits = p.replace(/\D/g, "").length;
      return digits >= 7 && digits <= 15;
    });

  const residue = rest
    .toLowerCase()
    .split(/[\s,;|•:()\[\]<>"'/\\=+*#-]+/)
    .map((w) => w.replace(/[.!?]+$/, ""))
    .filter((w) => w && !FILLER.has(w));
  if (residue.length > 0) return null;

  const all = { links: [...new Set([...links, ...bare])], emails: [...new Set(emails)], phones: [...new Set(phones)] };
  const total = all.links.length + all.emails.length + all.phones.length;
  if (total === 0 || total > MAX_ITEMS) return null;
  return all;
}
