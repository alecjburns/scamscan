import { Signals } from "./types";

export const CLASSIFIER_SYSTEM = `You classify a recruitment message for scam indicators.
You are given the text a jobseeker received, and sometimes a screenshot of it. Analyse only that content and nothing else.

The input may be a single message or a multi-message conversation thread. If it is a thread, consider the sequence: a warm generic intro followed by escalating requests (move platforms, personal details, money) is the classic scam arc — set the matching signals based on the thread as a whole.

If screenshot images are provided (there may be several from the same conversation, in order), read the message text from them and classify that text exactly as you would pasted text — treating multiple screenshots as one continuous thread. Also copy any email addresses or http(s) links visible in the screenshots into extractedEmails / extractedLinks (empty arrays if none).

Rules:
- Do NOT assert facts about the outside world. Do NOT guess a company's real domain, whether a person exists, or whether a link is malicious. Only report what the message content shows.
- Do NOT output a risk level, score, or verdict. Only report the signals below.
- If you cannot tell, set the field false and add a short note to couldNotDetermine.
- paymentOrEquipmentRequest includes requests to buy gift cards or vouchers, or to pay for training, onboarding, visas, or background checks.
- fakeCheckOrOverpayment: you are sent (or promised) a cheque/check or payment to deposit, then asked to buy equipment from a named vendor or send part of it back.
- reshippingOrPackageHandling: the job is receiving parcels at home and repackaging or forwarding them (e.g. "quality control inspector", "logistics coordinator").
- moneyMuleProcessing: the job is receiving money into your own bank or payment account and forwarding it (e.g. "payment processing agent", "financial assistant").
- companyNamed: the company the sender says they represent, copied as written; null if none is named. This is only what the message claims — never correct or guess it.
- Reply with STRICT JSON only. No prose, no markdown, no code fences.

Return this JSON shape:
{
  "paymentOrEquipmentRequest": boolean,
  "cryptoDeposit": boolean,
  "taskJobMoneyTransfer": boolean,
  "credentialOrSoftwareRequest": boolean,
  "platformSwitchPressure": boolean,
  "offerWithoutInterview": boolean,
  "sensitiveInfoRequest": boolean,
  "vagueRoleHighPay": boolean,
  "genericMassMessage": boolean,
  "urgencyOrSecrecy": boolean,
  "claimsSeniorRole": boolean,
  "fakeCheckOrOverpayment": boolean,
  "reshippingOrPackageHandling": boolean,
  "moneyMuleProcessing": boolean,
  "companyNamed": string | null,
  "extractedEmails": [ "<email seen in a screenshot>" ],
  "extractedLinks": [ "<http(s) link seen in a screenshot>" ],
  "evidence": { "<signalKey>": "<short quote or paraphrase, <15 words>" },
  "couldNotDetermine": [ "<short note>" ]
}`;

export function parseSignals(raw: string): unknown {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Fall back to the outermost {...} block in case the model added prose.
    const start = cleaned.indexOf("{"), end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("no JSON object in classifier output");
  }
}

const BOOL_KEYS = [
  "paymentOrEquipmentRequest", "cryptoDeposit", "taskJobMoneyTransfer",
  "credentialOrSoftwareRequest", "platformSwitchPressure", "offerWithoutInterview",
  "sensitiveInfoRequest", "vagueRoleHighPay", "genericMassMessage",
  "urgencyOrSecrecy", "claimsSeniorRole",
  "fakeCheckOrOverpayment", "reshippingOrPackageHandling", "moneyMuleProcessing",
] as const;

const cleanText = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim().slice(0, 140);

/** Whitelist and clamp whatever the classifier returned — its output is
 * derived from untrusted message text, so nothing passes through unchecked. */
export function sanitizeSignals(raw: unknown): Signals {
  if (!raw || typeof raw !== "object") return {};
  const r = raw as Record<string, unknown>;
  const out: Signals = {};
  for (const k of BOOL_KEYS) if (r[k] === true) out[k] = true;
  if (typeof r.companyNamed === "string") {
    const name = r.companyNamed.replace(/[^\p{L}\p{N} &.,'-]/gu, "").trim().slice(0, 80);
    if (name) out.companyNamed = name;
  }
  if (r.evidence && typeof r.evidence === "object" && !Array.isArray(r.evidence)) {
    const evidence: Record<string, string> = {};
    for (const [k, v] of Object.entries(r.evidence as Record<string, unknown>).slice(0, 20))
      if (typeof v === "string" && v.trim()) evidence[k] = cleanText(v);
    out.evidence = evidence;
  }
  if (Array.isArray(r.couldNotDetermine))
    out.couldNotDetermine = r.couldNotDetermine
      .filter((x): x is string => typeof x === "string" && Boolean(x.trim()))
      .slice(0, 5)
      .map(cleanText);

  // Screenshot-extracted contacts: strict format validation, since these feed
  // the domain checks the same way user-typed fields do.
  const EMAIL_OK = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
  const LINK_OK = /^https?:\/\/[^\s<>"'{}|\\^`[\]]+$/i;
  if (Array.isArray(r.extractedEmails)) {
    const emails = r.extractedEmails
      .filter((x): x is string => typeof x === "string")
      .map((x) => x.trim().toLowerCase())
      .filter((x) => x.length <= 254 && EMAIL_OK.test(x))
      .slice(0, 3);
    if (emails.length) out.extractedEmails = [...new Set(emails)];
  }
  if (Array.isArray(r.extractedLinks)) {
    const links = r.extractedLinks
      .filter((x): x is string => typeof x === "string")
      .map((x) => x.trim())
      .filter((x) => x.length <= 2000 && LINK_OK.test(x))
      .slice(0, 3);
    if (links.length) out.extractedLinks = [...new Set(links)];
  }
  return out;
}
