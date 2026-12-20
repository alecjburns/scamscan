import { Scenario, Signals } from "./types";

export const CLASSIFIER_SYSTEM = `You classify a message someone received for scam indicators.
You are given the text they received, and sometimes a screenshot of it. It may be a job/recruiter approach, a rental listing, a marketplace buyer or seller, a delivery/toll/parcel text, a "new number" message from a supposed relative, an online contact talking about investing, a business payment request, or something else. Analyse only that content and nothing else.

The input may be a single message or a multi-message conversation thread. If it is a thread, consider the sequence: a warm generic intro followed by escalating requests (move platforms, personal details, money) is the classic scam arc — set the matching signals based on the thread as a whole.

If screenshot images are provided (there may be several from the same conversation, in order), read the message text from them and classify that text exactly as you would pasted text — treating multiple screenshots as one continuous thread. Also copy any email addresses or http(s) links visible in the screenshots into extractedEmails / extractedLinks (empty arrays if none).

Rules:
- Do NOT assert facts about the outside world. Do NOT guess a company's real domain, whether a person exists, or whether a link is malicious. Only report what the message content shows.
- Do NOT output a risk level, score, or verdict. Only report the signals below.
- If you cannot tell, set the field false and add a short note to couldNotDetermine.
- scenario: one of "job", "rental", "marketplace", "delivery_toll", "family_impersonation", "romance_investment", "business_payment", "other". Use "job" whenever the message is about work, recruiting, or a role. Use "other" if none fits.

Signal definitions (set true only when the message shows it):
- paymentOrEquipmentRequest: asks you to pay up front for something — equipment, training, onboarding, visas, background checks, registration or "processing" fees.
- cryptoDeposit: asks you to deposit, buy, or transfer cryptocurrency.
- taskJobMoneyTransfer: paid "tasks" (rating, liking, boosting orders) that need you to top up or move money.
- credentialOrSoftwareRequest: asks you to install software, open a protected file, or hand over passwords or login details.
- platformSwitchPressure: pushes you to move the chat to WhatsApp, Telegram, SMS or similar.
- offerWithoutInterview: (job) an offer or next step with no real interview.
- sensitiveInfoRequest: asks early for bank, identity, or other personal details.
- vagueRoleHighPay: (job) high pay for a vaguely described role.
- genericMassMessage: reads like a mass send, not written to you.
- urgencyOrSecrecy: unusual urgency, deadlines, or asks to keep it secret.
- claimsSeniorRole: (job) sender implies they are a senior or established recruiter.
- fakeCheckOrOverpayment: you are sent (or promised) a cheque/check or payment to deposit, then asked to buy something from a named vendor or send part of it back.
- reshippingOrPackageHandling: (job) the job is receiving parcels at home and repackaging or forwarding them.
- moneyMuleProcessing: the job or favour is receiving money into your own bank or payment account and forwarding it.
- upfrontDepositBeforeViewing: (rental) a deposit, holding fee, or first payment is asked for before you can view the property or sign anything.
- landlordCannotShow: (rental) the landlord or agent is abroad, unavailable, or otherwise can't show the property; keys "posted" after payment.
- bankTransferPressure: insists on bank transfer, wire, money-transfer services, or payment apps without buyer protection, to "secure" something.
- fakePaymentConfirmation: (marketplace) a "payment confirmation"/"funds on hold" email or link, or a claim they overpaid and you should refund the difference.
- courierChosenByBuyer: (marketplace) insists on a courier, shipping agent, or pickup service that they choose, or you pay a shipping/insurance fee to receive payment.
- cardOrCodeToReceivePayment: asks for your card details, a one-time or verification code, or to enter bank/card details on a link "to receive" a payment.
- offPlatformPayment: (marketplace) asks to pay or be paid outside the marketplace's own checkout, or to continue off its chat.
- smallFeeViaLink: (delivery/toll) asks you to pay a small redelivery, toll, customs, or parcel fee through a link.
- fineOrPenaltyThreat: threatens fines, penalties, legal action, suspension, or account closure if you don't act.
- relativeNewNumber: claims to be a family member or friend writing from a new or borrowed number, or says they lost their phone.
- urgentMoneyRequest: asks you to send money, pay a bill, or transfer funds on someone's behalf, urgently.
- cannotCallOrVerify: avoids or refuses a phone or video call, or gives reasons you can't check who they are.
- investmentPlatformSteering: someone met online steers you to a crypto, trading, or investment platform or app.
- guaranteedReturns: promises guaranteed, risk-free, or unrealistically high returns.
- withdrawalFeeToRelease: asks for a fee, tax, or deposit before you can withdraw or "release" your funds or profits.
- changedBankDetails: (business) an invoice or payment request with new or changed bank/payee details.
- executiveImpersonation: (business) claims to be your boss, CEO, director, or a senior colleague asking for a payment or favour.
- giftCardPurchase: asks you to buy gift cards or vouchers and send the codes or photos of them.
- companyNamed: the company or organisation the sender says they represent, copied as written; null if none is named. This is only what the message claims — never correct or guess it.
- Reply with STRICT JSON only. No prose, no markdown, no code fences.

Return this JSON shape. Include only the signal keys that are true — any signal you leave out counts as false:
{
  "scenario": "job" | "rental" | "marketplace" | "delivery_toll" | "family_impersonation" | "romance_investment" | "business_payment" | "other",
  "<signalKey that is true>": true,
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
  "upfrontDepositBeforeViewing", "landlordCannotShow", "bankTransferPressure",
  "fakePaymentConfirmation", "courierChosenByBuyer", "cardOrCodeToReceivePayment", "offPlatformPayment",
  "smallFeeViaLink", "fineOrPenaltyThreat",
  "relativeNewNumber", "urgentMoneyRequest", "cannotCallOrVerify",
  "investmentPlatformSteering", "guaranteedReturns", "withdrawalFeeToRelease",
  "changedBankDetails", "executiveImpersonation", "giftCardPurchase",
] as const;

export const SCENARIOS: readonly Scenario[] = [
  "job", "rental", "marketplace", "delivery_toll", "family_impersonation",
  "romance_investment", "business_payment", "other",
];

const cleanText = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim().slice(0, 140);

/** Whitelist and clamp whatever the classifier returned — its output is
 * derived from untrusted message text, so nothing passes through unchecked. */
export function sanitizeSignals(raw: unknown): Signals {
  if (!raw || typeof raw !== "object") return {};
  const r = raw as Record<string, unknown>;
  const out: Signals = {};
  for (const k of BOOL_KEYS) if (r[k] === true) out[k] = true;
  out.scenario = SCENARIOS.includes(r.scenario as Scenario) ? (r.scenario as Scenario) : "other";
  if (typeof r.companyNamed === "string") {
    const name = r.companyNamed.replace(/[^\p{L}\p{N} &.,'-]/gu, "").trim().slice(0, 80);
    if (name) out.companyNamed = name;
  }
  if (r.evidence && typeof r.evidence === "object" && !Array.isArray(r.evidence)) {
    const evidence: Record<string, string> = {};
    for (const [k, v] of Object.entries(r.evidence as Record<string, unknown>).slice(0, 30))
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
