import { levenshtein, registrableDomain } from "./domains";

/** Well-known brands that scam links and sender addresses imitate, with the
 * registrable domains each one actually uses. A curated, static list — the
 * check is pure string comparison against it, never a guess about a
 * company's real domain. Brands missing here simply aren't checked. */
const BRANDS: Array<{ name: string; key: string; domains: string[] }> = [
  { name: "PayPal", key: "paypal", domains: ["paypal.com", "paypal.me", "paypal.co.uk", "paypalobjects.com"] },
  { name: "Amazon", key: "amazon", domains: ["amazon.com", "amazon.co.uk", "amazon.de", "amazon.ca", "amazon.com.au", "amazon.in", "amazon.fr", "amazon.es", "amazon.it", "amazonaws.com", "amazon.jobs", "amzn.to"] },
  { name: "Apple", key: "apple", domains: ["apple.com", "icloud.com", "me.com"] },
  { name: "Apple", key: "appleid", domains: ["apple.com", "icloud.com"] },
  { name: "Microsoft", key: "microsoft", domains: ["microsoft.com", "live.com", "outlook.com", "office.com", "microsoftonline.com"] },
  { name: "Netflix", key: "netflix", domains: ["netflix.com"] },
  { name: "Royal Mail", key: "royalmail", domains: ["royalmail.com", "royalmail.co.uk", "royalmailgroup.com"] },
  { name: "Parcelforce", key: "parcelforce", domains: ["parcelforce.com", "parcelforce.co.uk"] },
  { name: "Evri", key: "evri", domains: ["evri.com"] },
  { name: "DPD", key: "dpd", domains: ["dpd.co.uk", "dpd.com", "dpdlocal.co.uk"] },
  { name: "DHL", key: "dhl", domains: ["dhl.com", "dhl.co.uk", "dhl.de"] },
  { name: "FedEx", key: "fedex", domains: ["fedex.com"] },
  { name: "UPS", key: "ups", domains: ["ups.com"] },
  { name: "USPS", key: "usps", domains: ["usps.com"] },
  { name: "HMRC", key: "hmrc", domains: ["hmrc.gov.uk", "gov.uk"] },
  { name: "DVLA", key: "dvla", domains: ["dvla.gov.uk", "gov.uk"] },
  { name: "E-ZPass", key: "ezpass", domains: ["e-zpassny.com", "ezpassnj.com", "e-zpassiag.com", "ezpassva.com", "ezpassmd.com"] },
  { name: "SunPass", key: "sunpass", domains: ["sunpass.com"] },
  { name: "FasTrak", key: "fastrak", domains: ["bayareafastrak.org", "thetollroads.com"] },
  { name: "eBay", key: "ebay", domains: ["ebay.com", "ebay.co.uk", "ebay.de", "ebay.com.au"] },
  { name: "Facebook", key: "facebook", domains: ["facebook.com", "fb.com", "fb.me", "meta.com"] },
  { name: "Instagram", key: "instagram", domains: ["instagram.com"] },
  { name: "WhatsApp", key: "whatsapp", domains: ["whatsapp.com", "wa.me", "whatsapp.net"] },
  { name: "LinkedIn", key: "linkedin", domains: ["linkedin.com", "lnkd.in"] },
  { name: "Google", key: "google", domains: ["google.com", "google.co.uk", "gmail.com", "goo.gl", "youtube.com"] },
  { name: "DocuSign", key: "docusign", domains: ["docusign.com", "docusign.net"] },
  { name: "Dropbox", key: "dropbox", domains: ["dropbox.com"] },
  { name: "Coinbase", key: "coinbase", domains: ["coinbase.com"] },
  { name: "Binance", key: "binance", domains: ["binance.com"] },
  { name: "MetaMask", key: "metamask", domains: ["metamask.io"] },
  { name: "Barclays", key: "barclays", domains: ["barclays.co.uk", "barclays.com"] },
  { name: "HSBC", key: "hsbc", domains: ["hsbc.co.uk", "hsbc.com"] },
  { name: "Lloyds", key: "lloyds", domains: ["lloydsbank.com", "lloyds.com", "lloydsbankinggroup.com"] },
  { name: "NatWest", key: "natwest", domains: ["natwest.com"] },
  { name: "Santander", key: "santander", domains: ["santander.co.uk", "santander.com"] },
  { name: "Monzo", key: "monzo", domains: ["monzo.com", "monzo.me"] },
  { name: "Revolut", key: "revolut", domains: ["revolut.com", "revolut.me"] },
  { name: "Chase", key: "chase", domains: ["chase.com", "jpmorganchase.com"] },
  { name: "Wells Fargo", key: "wellsfargo", domains: ["wellsfargo.com"] },
  { name: "Bank of America", key: "bankofamerica", domains: ["bankofamerica.com", "bofa.com"] },
  { name: "Vinted", key: "vinted", domains: ["vinted.com", "vinted.co.uk", "vinted.fr"] },
  { name: "Gumtree", key: "gumtree", domains: ["gumtree.com", "gumtree.com.au"] },
  { name: "Depop", key: "depop", domains: ["depop.com"] },
  { name: "Rightmove", key: "rightmove", domains: ["rightmove.co.uk"] },
  { name: "Zoopla", key: "zoopla", domains: ["zoopla.co.uk"] },
  { name: "Airbnb", key: "airbnb", domains: ["airbnb.com", "airbnb.co.uk"] },
];

// Common character swaps used to dodge exact-name checks (paypa1, amaz0n).
const DIGIT_SWAPS: Record<string, string> = { "0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b" };
const deSwap = (s: string) => s.replace(/[0134578]/g, (c) => DIGIT_SWAPS[c] ?? c);

/** Names distinctive enough to flag even when run into other words
 * (securepaypalverify.com). Plain words like "apple" or "chase" are not. */
const DISTINCTIVE = new Set([
  "paypal", "netflix", "royalmail", "parcelforce", "microsoft", "docusign", "coinbase",
  "binance", "metamask", "barclays", "santander", "wellsfargo", "bankofamerica",
  "instagram", "facebook", "whatsapp", "linkedin", "revolut", "rightmove", "gumtree",
]);

/** Short brand names (ups, dhl, dpd) are only flagged inside a hyphenated
 * domain when it also carries a lure word, so "start-ups.com" stays clean. */
const LURE_WORDS = new Set([
  "track", "tracking", "delivery", "deliver", "redelivery", "redeliver", "parcel", "package",
  "customs", "fee", "fees", "pay", "payment", "secure", "login", "signin", "verify",
  "verification", "account", "support", "help", "refund", "billing", "update", "toll", "service",
]);
const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export type BrandImpersonation = {
  brand: string;
  /** typo: a misspelt / character-swapped brand name — deliberate imitation.
   * name: the real brand name inside an unrelated domain (e.g. paypal-secure-login.com). */
  kind: "typo" | "name";
};

/** Is this domain imitating a well-known brand it doesn't belong to? */
export function brandImpersonation(domain: string): BrandImpersonation | null {
  const host = domain.toLowerCase().replace(/^www\./, "").replace(/\.+$/, "");
  const reg = registrableDomain(host);
  const label = reg.split(".")[0] ?? "";
  const labelClean = clean(label);
  const labelTokens = label.split("-").filter(Boolean);
  const subTokens = host.slice(0, Math.max(0, host.length - reg.length)).split(/[.-]/).filter(Boolean);

  for (const b of BRANDS) {
    const official = b.domains.some((d) => reg === d || host === d || host.endsWith(`.${d}`));
    if (official) return null;
  }
  // Undo digit swaps (paypa1 → paypal) so swapped names are caught too; a
  // match that only appears after undoing them is a deliberate imitation.
  const forms = [
    { label: labelClean, tokens: labelTokens.map(clean), sub: subTokens.map(clean), swapped: false },
    { label: deSwap(labelClean), tokens: labelTokens.map((t) => deSwap(clean(t))), sub: subTokens.map((t) => deSwap(clean(t))), swapped: true },
  ];
  const lured = labelTokens.some((t) => LURE_WORDS.has(clean(t)));
  for (const b of BRANDS) {
    const short = b.key.length < 5;
    for (const f of forms) {
      const named =
        f.label === b.key ||
        (f.tokens.length > 1 && f.tokens.includes(b.key) && (!short || lured)) ||
        f.sub.includes(b.key) ||
        (DISTINCTIVE.has(b.key) && f.label.includes(b.key));
      if (named) return { brand: b.name, kind: f.swapped ? "typo" : "name" };
    }
    // One-letter misspelling of a longer brand name (paypai, netflx).
    if (b.key.length >= 6 && labelClean !== b.key && Math.abs(labelClean.length - b.key.length) <= 1 &&
        levenshtein(labelClean, b.key) === 1)
      return { brand: b.name, kind: "typo" };
  }
  return null;
}
