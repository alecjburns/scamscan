import { Scenario, Signals, UserInput } from "./types";

/** Scenario-specific wording for guidance, replies, predictions and
 * missing-info prompts. Pure copy — the verdict never depends on it. Job
 * wording (recruiter, role, interview) lives only in the "job" entry. */
export type ScenarioCopy = {
  /** checks_run line for the wording classifier. */
  wordingCheck: string;
  /** "…isn't proof that ___ is genuine." */
  subject: string;
  highDo: string[];
  highDont: string[];
  someDo: string[];
  someDont: string[];
  lowDo: string[];
  /** Copy-paste verification replies; undefined = no reply is the right move. */
  someReply?: (officialDom?: string) => string;
  lowReply?: (officialDom?: string) => string;
  someReplyNote?: string;
  /** Fallback "likely next move" when no specific signal matched. */
  predict: string;
  /** Scenario-specific missing inputs (shown after the generic "full message"). */
  missing: (input: UserInput) => string[];
};

const STD_HIGH_DONT = [
  "Don't reply, click links, or open attachments from the message",
  "Don't send money, crypto, gift cards, ID documents, passwords, or one-time codes",
];

export const SCENARIO_COPY: Record<Scenario, ScenarioCopy> = {
  job: {
    wordingCheck: "Message text for recruitment-scam wording patterns",
    subject: "the role is real",
    highDo: [
      "Find the company yourself (search / official site) and contact careers or HR that way",
      "Keep a copy of the message if you may report it later",
    ],
    highDont: [
      ...STD_HIGH_DONT,
      "Don't move the chat to WhatsApp, Telegram, or SMS because they asked",
    ],
    someDo: [
      "Check the company on its official website (not a link they sent)",
      "Prefer a corporate email domain or a video call you set up",
    ],
    someDont: [
      "Don't click application or calendar links from the message yet",
      "Don't share bank details, ID, or login credentials",
      "Don't pay for equipment, training, or 'onboarding' fees",
    ],
    lowDo: [
      "Confirm the recruiter and role via the company's official careers page or phone",
      "Use contact details you find yourself, not only what was in the message",
    ],
    someReplyNote:
      "A verification request a real recruiter can meet in minutes — and a scammer usually won't. Send it and judge the reaction: deflection or urgency is your answer.",
    someReply: (dom) =>
      `Before we go any further, could you resend the role details ${dom ? `from your company email address (@${dom})` : "from your company's official email domain"} and set up a short video call? I don't move to other messaging apps or share personal documents until a role is verified.`,
    lowReply: (dom) =>
      `Thanks for reaching out. Before I proceed, could you point me to this role on your official careers page${dom ? ` (${dom})` : ""} or confirm the details from your company email address?`,
    predict:
      "Expect escalating urgency and a request that costs you something — money, documents, or account access. That request is the moment to stop.",
    missing: (i) => [
      !i.email ? "The sender's email address (from the From: line or their signature)" : null,
      !i.applicationLink ? "Any link they sent — application, booking, or portal" : null,
      !i.companyWebsite ? "The company's official website, so we can compare domains" : null,
      !i.claimedCompany ? "The company name they claim to represent" : null,
    ].filter((x): x is string => Boolean(x)),
  },

  rental: {
    wordingCheck: "Message text for rental-scam wording patterns",
    subject: "the listing is genuine",
    highDo: [
      "View the property in person (or by live video with someone you trust there) before paying anything",
      "Deal only through a letting agent or listing site you find yourself, and report the listing to the site it's on",
      "Keep a copy of the messages and the listing",
    ],
    highDont: [
      ...STD_HIGH_DONT,
      "Don't pay a deposit or 'holding fee' to secure a place you haven't seen",
    ],
    someDo: [
      "Insist on viewing the property before paying anything",
      "Check the landlord or agent independently — the agent's own website, or a property ownership record",
    ],
    someDont: [
      "Don't pay a deposit or holding fee before a viewing and a written tenancy agreement",
      "Don't pay by bank transfer, crypto, or gift cards to someone you haven't met",
      "Don't send ID or payslips until you've verified the landlord or agent",
    ],
    lowDo: [
      "View the property in person before paying anything",
      "Check the landlord or agent using contact details you find yourself",
    ],
    someReplyNote:
      "A request any genuine landlord or agent can meet — a viewing first. Excuses for why you can't see it are your answer.",
    someReply: () =>
      "Before I pay anything, I'd like to view the property in person (or on a live video call) and see the tenancy agreement. I'll only pay a deposit after that, through the agent or a deposit protection scheme.",
    lowReply: () =>
      "Thanks — could we arrange a viewing? I'll pay any deposit after I've seen the property and the tenancy agreement.",
    predict:
      "Expect a push to pay a deposit or \u201Cholding fee\u201D by bank transfer to secure the place before any viewing — often with a story about being abroad and posting the keys. Once paid, the \u201Clandlord\u201D stops replying.",
    missing: (i) => [
      !i.applicationLink ? "The listing link, or the site it's on" : null,
      !i.email ? "The landlord's or agent's email address" : null,
      !i.companyWebsite ? "The letting agent's official website, if there is one, so we can compare domains" : null,
    ].filter((x): x is string => Boolean(x)),
  },

  marketplace: {
    wordingCheck: "Message text for marketplace buyer/seller scam wording patterns",
    subject: "the buyer or seller is genuine",
    highDo: [
      "Keep the sale or purchase inside the marketplace's own messages and checkout",
      "Report the account with the marketplace's report button",
      "Only hand over an item once payment shows in your own bank or app — not because of an email",
    ],
    highDont: [
      ...STD_HIGH_DONT,
      "Don't enter card details or share a code to 'receive' a payment — receiving money never needs them",
    ],
    someDo: [
      "Check any payment in the marketplace app or your bank directly, never through a link or email they send",
      "Keep chat and payment on the platform",
    ],
    someDont: [
      "Don't enter card details or share codes to 'receive' a payment",
      "Don't use a courier or shipping service the other person picks",
      "Don't refund an 'overpayment'",
    ],
    lowDo: [
      "Keep chat and payment inside the marketplace",
      "Meet somewhere public, and check the item or the payment before handing anything over",
    ],
    someReplyNote:
      "A simple condition genuine buyers and sellers accept — keeping it on the platform. Pushback is your answer.",
    someReply: () =>
      "I only deal through the platform's own checkout and messages, or cash on collection in person. If that works for you, let's go ahead.",
    lowReply: () =>
      "Happy to go ahead — I'll keep this to the platform's own messages and checkout.",
    predict:
      "Expect a fake \u201Cpayment received\u201D email or link asking you to enter card details or a code to \u201Crelease\u201D the money, or a request to use their courier. No real payment exists.",
    missing: (i) => [
      !i.applicationLink ? "The listing link, or any link they sent about payment" : null,
      !i.email ? "Any email address that sent you a 'payment' notice" : null,
      "How long their marketplace profile has been active, and its reviews",
    ].filter((x): x is string => Boolean(x)),
  },

  delivery_toll: {
    wordingCheck: "Message text for delivery, toll and fine scam wording patterns",
    subject: "the message is genuine",
    highDo: [
      "Check any delivery, toll, or fine by opening the carrier's or agency's site or app yourself — type the address, don't tap the link",
      "Forward scam texts to your network's spam number (7726 in the UK and US), then delete them",
      "If you entered card details, call your bank on the number on your card now",
    ],
    highDont: [
      ...STD_HIGH_DONT,
      "Don't reply — even \u201CSTOP\u201D confirms your number is live",
    ],
    someDo: [
      "Open the carrier's or agency's official site or app yourself and check tracking or your account there",
    ],
    someDont: [
      "Don't tap the link or pay a 'redelivery', toll, or customs fee from a text",
      "Don't enter card details on a page you reached from the message",
      "Don't reply — even \u201CSTOP\u201D confirms your number is live",
    ],
    lowDo: [
      "Check the tracking or account on the official app or site you open yourself",
    ],
    predict:
      "Expect the link to open a convincing copy of the carrier's or agency's payment page. The small fee is bait — the real goal is your card details, often followed by a call or text from \u201Cyour bank\u201D asking for a code.",
    missing: (i) => [
      !i.applicationLink ? "The link in the text, exactly as sent" : null,
      "The number or address it came from",
      !i.claimedCompany ? "Which carrier or agency it claims to be from" : null,
    ].filter((x): x is string => Boolean(x)),
  },

  family_impersonation: {
    wordingCheck: "Message text for family and friend impersonation wording patterns",
    subject: "it's really them",
    highDo: [
      "Call your relative on the number you already have for them, or check with another family member",
      "Ask something only they would know",
      "Report and block the new number in WhatsApp or your messages app",
    ],
    highDont: [
      ...STD_HIGH_DONT,
      "Don't pay a bill or send money to an account that isn't theirs",
    ],
    someDo: [
      "Call the old number you have for them, or reach them another way",
      "Ask something only they would know",
    ],
    someDont: [
      "Don't send money or pay a bill for them until you've spoken to them by voice",
      "Don't accept \u201CI can't talk right now\u201D as a reason to skip checking",
      "Don't share codes sent to your phone",
    ],
    lowDo: [
      "Call them on the number you already have before sending anything",
    ],
    someReplyNote:
      "A real relative won't mind a quick call. If they can't or won't talk, don't send anything.",
    someReply: () =>
      "Before I send anything I need to hear your voice — I'll call you on your old number now, or you can call me.",
    lowReply: () =>
      "Good to hear from you — give me a quick call so I can save the new number properly.",
    predict:
      "Expect a request to pay an urgent bill or send money to an account that isn't theirs (\u201Cit's a friend's account, mine's locked\u201D), with reasons they can't call. More requests usually follow the first payment.",
    missing: () => [
      "The number it came from",
      "Whether they've asked for money, a payment, or a code",
    ],
  },

  romance_investment: {
    wordingCheck: "Message text for romance and investment scam wording patterns",
    subject: "the person or platform is genuine",
    highDo: [
      "Stop sending money, and don't pay any fee or tax to 'release' funds — it never releases them",
      "Check the platform's name against your financial regulator's warning list (for example the FCA, SEC, or ASIC)",
      "Report the profile on the app or site where you met",
    ],
    highDont: [
      ...STD_HIGH_DONT,
      "Don't let someone you've only met online guide your investments",
    ],
    someDo: [
      "Search the platform name with \u201Cscam\u201D and check your financial regulator's warning list",
      "Video-call the person before trusting anything about them",
    ],
    someDont: [
      "Don't deposit money or crypto on a platform they recommended",
      "Don't pay fees, taxes, or 'unlock' deposits to withdraw",
      "Don't move money because of a relationship that's only online",
    ],
    lowDo: [
      "Check any investment platform against your financial regulator's register before using it",
    ],
    someReplyNote:
      "Genuine people are fine leaving money out of it. Pressure to keep investing is your answer.",
    someReply: () =>
      "I don't invest on platforms suggested by people I've met online. If you're genuine, let's keep talking without the investing — and I'd like a video call.",
    lowReply: () => "I'd like to do a video call before we go any further.",
    predict:
      "Expect early \u201Cprofits\u201D on a slick dashboard and encouragement to invest more. When you try to withdraw, a fee, tax, or \u201Cverification deposit\u201D is demanded — then another. The balance isn't real.",
    missing: (i) => [
      !i.applicationLink ? "The name or link of any platform or app they mentioned" : null,
      "How you met, and how long you've been talking",
      "Any wallet address or payment details they sent",
    ].filter((x): x is string => Boolean(x)),
  },

  business_payment: {
    wordingCheck: "Message text for invoice, payment and boss-impersonation scam wording patterns",
    subject: "the request is genuine",
    highDo: [
      "Call the supplier or colleague on a number you already have (not one in the message) to confirm any bank change or payment",
      "Tell your finance team or manager before anything is paid",
      "If money has already gone, call your bank immediately — fast action sometimes recovers it",
    ],
    highDont: [
      ...STD_HIGH_DONT,
      "Don't change payee bank details or keep the request secret because the message says so",
    ],
    someDo: [
      "Verify the request by phone using contact details from your own records",
      "Follow your normal payment-approval process, even if told it's urgent",
    ],
    someDont: [
      "Don't change payee bank details based on an email or message",
      "Don't buy gift cards or make payments because a 'boss' asked by message",
      "Don't keep it secret — secrecy is asked for to stop you checking",
    ],
    lowDo: [
      "Confirm payment requests through a known phone number or in person",
    ],
    someReplyNote:
      "A standard check any genuine supplier or colleague expects. Pushback or extra urgency is your answer.",
    someReply: () =>
      "I'll need to confirm this by phone, using the number I already have on file, before any payment or bank detail change goes through — that's our standard process.",
    lowReply: () =>
      "Thanks — I'll process this through our usual approval steps and confirm by phone.",
    predict:
      "Expect follow-up pressure to pay today, a reason you can't call to check (\u201Cin a meeting\u201D, \u201Ctravelling\u201D), and possibly a request to keep it quiet. Money sent to the new account is usually moved on within hours.",
    missing: (i) => [
      !i.email ? "The sender's full email address (from the From: line)" : null,
      "The invoice or any bank details they sent",
      !i.companyWebsite ? "The supplier's or your company's official website, so we can compare domains" : null,
    ].filter((x): x is string => Boolean(x)),
  },

  account_alert: {
    wordingCheck: "Message text for bank, account and tech-support scam wording patterns",
    subject: "the alert is genuine",
    highDo: [
      "Open the organisation's own app, or type its website address yourself, and check your account there",
      "Call the number on the back of your card or on the official website",
      "If you already entered card or login details, call your bank now and change the password",
    ],
    highDont: [
      ...STD_HIGH_DONT,
      "Don't call the number in the message, and don't move money to keep it \u201Csafe\u201D",
    ],
    someDo: ["Check the account in its official app or website, reached without using this message"],
    someDont: [
      "Don't use the link or phone number in the message",
      "Don't share passwords, PINs, or one-time codes with anyone",
    ],
    lowDo: ["If you want to act on it, go through the official app or website yourself"],
    predict:
      "Expect a page or a caller that looks and sounds official, asking for your login, card details or a one-time code, or telling you to move money. Your bank will never ask you to move money to keep it safe.",
    missing: (i) => [
      !i.email ? "The sender's email address or phone number" : null,
      !i.applicationLink ? "Any link in the message" : null,
    ].filter((x): x is string => Boolean(x)),
  },

  blackmail: {
    wordingCheck: "Message text for blackmail wording patterns",
    subject: "the message is harmless",
    highDo: [
      "Stop all contact, but keep the messages as evidence",
      "Report it to the police. You have not done anything wrong, and they deal with this often",
      "Tell someone you trust. If you're under 18, Report Remove (UK) or Take It Down (US) can help get images removed",
    ],
    highDont: [
      "Don't pay. Paying usually leads to more demands",
      "Don't reply, negotiate, or send anything else",
    ],
    someDo: ["Keep the messages and talk to someone you trust or the police"],
    someDont: ["Don't pay or send anything"],
    lowDo: ["If it worries you, talk to someone you trust or the police"],
    predict:
      "Expect more messages, shorter deadlines and bigger threats. Many of these are sent in bulk by people who have nothing on you, and paying tends to bring more demands.",
    missing: () => [],
  },

  advance_fee: {
    wordingCheck: "Message text for prize, loan and advance-fee scam wording patterns",
    subject: "the offer is genuine",
    highDo: [
      "Ignore and delete it: you can't win a draw you never entered",
      "For a loan or money recovery, check the firm on your financial regulator's official register",
    ],
    highDont: [
      ...STD_HIGH_DONT,
      "Don't pay a fee to receive a prize, loan, inheritance, or refund",
    ],
    someDo: ["Contact the organisation using details you find yourself and ask if the offer is real"],
    someDont: ["Don't pay any fee or share bank or identity details to receive money"],
    lowDo: ["Confirm the offer with the organisation using details you find yourself"],
    predict:
      "Expect a fee, tax or \u201Cinsurance\u201D to pay before the money is released, then another after that. The money never arrives.",
    missing: (i) => [
      !i.email ? "The sender's email address or phone number" : null,
      !i.claimedCompany ? "The organisation they say they're from" : null,
    ].filter((x): x is string => Boolean(x)),
  },

  other: {
    wordingCheck: "Message text for common scam wording patterns",
    subject: "the message is genuine",
    highDo: [
      "Contact the organisation through a website or phone number you find yourself",
      "Report the message on the platform it came from",
      "Keep a copy of the message if you may report it later",
    ],
    highDont: [
      ...STD_HIGH_DONT,
      "Don't move the chat to WhatsApp, Telegram, or SMS because they asked",
    ],
    someDo: [
      "Check the claim directly with the organisation, using contact details you find yourself",
      "Look up the sender or link independently",
    ],
    someDont: [
      "Don't click links or open attachments from the message yet",
      "Don't share bank details, ID, passwords, or one-time codes",
      "Don't pay anything to unlock, release, or secure something",
    ],
    lowDo: [
      "Confirm through contact details you find yourself, not ones in the message",
    ],
    someReplyNote:
      "A check any genuine sender can live with. Deflection or urgency is your answer.",
    someReply: () =>
      "Before I go any further, I'll confirm this directly with your organisation using contact details I find myself.",
    lowReply: () =>
      "Thanks — I'll confirm this through your official website before going ahead.",
    predict:
      "Expect escalating urgency and a request that costs you something — money, documents, codes, or account access. That request is the moment to stop.",
    missing: (i) => [
      !i.email ? "The sender's email address or phone number" : null,
      !i.applicationLink ? "Any link they sent" : null,
      !i.claimedCompany ? "Who they claim to be (organisation or person)" : null,
    ].filter((x): x is string => Boolean(x)),
  },
};

/** Signals only a given scenario produces — used to settle the scenario
 * when the classifier said "other" or didn't run. */
const SCENARIO_SIGNALS: Array<[Exclude<Scenario, "other">, Array<keyof Signals>]> = [
  ["blackmail", ["blackmailThreat"]],
  ["account_alert", ["safeAccountTransfer", "accountProblemLink", "unexpectedChargeCallback"]],
  ["advance_fee", ["prizeOrWindfall", "moneyRecoveryOffer"]],
  ["family_impersonation", ["relativeNewNumber"]],
  ["business_payment", ["changedBankDetails", "executiveImpersonation"]],
  ["delivery_toll", ["smallFeeViaLink"]],
  ["romance_investment", ["onlineContactMoneyRequest", "wrongNumberOpener", "investmentPlatformSteering", "guaranteedReturns", "withdrawalFeeToRelease"]],
  ["rental", ["upfrontDepositBeforeViewing", "landlordCannotShow"]],
  ["marketplace", ["payBeforeReceiving", "fakePaymentConfirmation", "courierChosenByBuyer", "cardOrCodeToReceivePayment", "offPlatformPayment"]],
  ["job", ["offerWithoutInterview", "vagueRoleHighPay", "taskJobMoneyTransfer", "reshippingOrPackageHandling", "claimsSeniorRole"]],
];

/** Deterministic keyword hints — a fallback only when no classifier scenario
 * is available (classifier failed or skipped). */
const SCENARIO_HINTS: Array<[Exclude<Scenario, "other">, RegExp]> = [
  ["family_impersonation", /\b(hi|hey|hello)\s+(mum|mom|mam|dad|mummy|daddy)\b|\bnew number\b|\blost my phone\b|\bbroke my phone\b/i],
  ["delivery_toll", /\b(parcel|redeliver\w*|delivery fee|customs fee|toll|unpaid toll|tracking number|missed delivery)\b/i],
  ["business_payment", /\b(invoice|remittance|accounts payable|new bank details|updated bank details|wire transfer|ceo)\b/i],
  ["rental", /\b(rent|rental|flat|apartment|landlord|tenan\w*|viewing|lease|letting)\b/i],
  ["marketplace", /\b(buyer|seller|listing|marketplace|vinted|gumtree|craigslist|depop|ebay)\b/i],
  ["romance_investment", /\b(trading platform|investment platform|guaranteed returns?|withdraw\w*|usdt|forex)\b/i],
  ["job", /\b(jobs?|roles?|position|recruit\w*|hiring|interview\w*|salary|vacanc\w*|candidates?|resume|cv|onboarding)\b/i],
];

export function resolveScenario(signals: Signals, input: UserInput): Scenario {
  if (signals.scenario && signals.scenario !== "other") return signals.scenario;
  for (const [scenario, keys] of SCENARIO_SIGNALS)
    if (keys.some((k) => signals[k] === true)) return scenario;
  // The classifier ran and said "other": respect it.
  if (signals.scenario === "other") return "other";
  if (input.linkedin || input.contactSource === "linkedin") return "job";
  for (const [scenario, re] of SCENARIO_HINTS) if (re.test(input.message ?? "")) return scenario;
  return "other";
}
