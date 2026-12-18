import { Report, Finding, Signals, UserInput, RiskLevel, Confidence, SuggestedReply } from "./types";
import { scoreLinkedIn } from "./linkedin";
import { isLikelyAgencyDomain } from "./agencies";
import { inspectLinks } from "./links";
import { CHAT_APP_DOMAINS, NEUTRAL_PLATFORMS, WEBMAIL_DOMAINS } from "./webmail";

const normalise = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");

const TWO_PART_SUFFIXES = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "com.au", "net.au", "org.au", "co.nz",
  "co.jp", "co.in", "co.za", "com.br", "com.mx", "com.sg", "com.hk", "com.tr",
  "co.kr", "com.cn",
]);

function registrableDomain(domain: string): string {
  const parts = domain.split(".").filter(Boolean);
  if (parts.length <= 2) return domain;
  const lastTwo = parts.slice(-2).join(".");
  return TWO_PART_SUFFIXES.has(lastTwo) ? parts.slice(-3).join(".") : lastTwo;
}

function domainOf(s?: string): string | undefined {
  if (!s) return undefined;
  const t = s.trim().toLowerCase();
  const email = t.match(/@([^\s/]+)/)?.[1];
  const url = t.match(/https?:\/\/([^/\s:]+)/)?.[1];
  let host = email ?? url;
  if (!host) {
    const bare = t.split(/[/?#]/)[0].split(":")[0];
    if (/^[^\s@]+\.[^\s@]+$/.test(bare)) host = bare;
  }
  if (!host) return undefined;
  host = host.replace(/^www\./, "").replace(/\.+$/, "");
  return host || undefined;
}

function levenshtein(a: string, b: string): number {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i-1][j]+1, m[i][j-1]+1, m[i-1][j-1] + (a[i-1]===b[j-1]?0:1));
  return m[a.length][b.length];
}

function isLookalike(suspect: string, official: string): boolean {
  const sReg = registrableDomain(suspect), oReg = registrableDomain(official);
  const s = normalise(sReg.split(".")[0]), o = normalise(oReg.split(".")[0]);
  if (!s || !o || s === o) return false;
  if (s.includes(o)) return true;
  if (Math.abs(s.length - o.length) <= 3 && levenshtein(s, o) <= 2) return true;
  if (o.length >= 3) {
    const sub = suspect.slice(0, suspect.length - sReg.length);
    if (normalise(sub).includes(o)) return true;
  }
  return false;
}

const COMPANY_SUFFIXES =
  /\b(inc|incorporated|llc|ltd|limited|plc|corp|corporation|co|company|group|holdings|gmbh|sa|ag|bv|pty|the)\b\.?/gi;

/** Normalised forms of a claimed company name to compare against domains:
 * the full name and its first word, e.g. "Amazon Web Services" →
 * ["amazonwebservices", "amazon"]. Short names are skipped as too noisy. */
function brandKeys(company?: string): string[] {
  if (!company) return [];
  const words = company.replace(COMPANY_SUFFIXES, " ").split(/\s+/).map(normalise).filter(Boolean);
  const keys = [words.join(""), words[0] ?? ""].filter((k) => k.length >= 4);
  return [...new Set(keys)];
}

type NameMatch = "match" | "lookalike" | "unrelated";

function compareToBrand(domain: string, brands: string[]): NameMatch {
  const reg = registrableDomain(domain);
  const label = normalise(reg.split(".")[0]);
  const sub = normalise(domain.slice(0, domain.length - reg.length));
  if (brands.some((b) => label === b || (label.length >= 4 && b.includes(label)))) return "match";
  if (
    brands.some(
      (b) =>
        label.includes(b) ||
        sub.includes(b) ||
        (b.length >= 5 && Math.abs(label.length - b.length) <= 3 && levenshtein(label, b) <= 2)
    )
  )
    return "lookalike";
  return "unrelated";
}

async function domainAgeDays(domain: string): Promise<number|null> {
  try {
    const r = await fetch(`https://rdap.org/domain/${registrableDomain(domain)}`, {
      redirect: "follow",
      signal: AbortSignal.timeout(4000),
      next: { revalidate: 86_400 },
    } as RequestInit);
    if (!r.ok) return null;
    const data = await r.json();
    const reg = (data.events || []).find((e: { eventAction?: string }) => e.eventAction === "registration");
    if (!reg?.eventDate) return null;
    return Math.floor((Date.now() - new Date(reg.eventDate).getTime()) / 86_400_000);
  } catch { return null; }
}

export async function assess(input: UserInput, signals: Signals): Promise<Report> {
  const concerning: Finding[] = [], positive: Finding[] = [], unverified: Finding[] = [];
  const softExtra: Finding[] = [];
  const isLinkedIn = input.contactSource === "linkedin" || Boolean(input.linkedin);
  const checks_run: string[] = ["The text of the message you pasted"];
  if (!signals.classifierFailed) checks_run[0] = "Message text for recruitment-scam wording patterns";
  else checks_run.push("Message-content classifier (unavailable this time)");

  const ev = signals.evidence ?? {};
  const quote = (key: keyof Signals) => {
    const q = ev[key as string];
    return q ? ` (\u201C${q}\u201D)` : "";
  };
  const say = (id: string, key: keyof Signals, fb: string): Finding =>
    ({ id, explanation: `${fb}${quote(key)}` });

  // STEP 1: HARD OVERRIDES
  const overrides: Array<[boolean|undefined, string, keyof Signals, string]> = [
    [signals.paymentOrEquipmentRequest,"override_payment","paymentOrEquipmentRequest","You were asked to pay for equipment or fees up front — a hallmark of recruitment fraud."],
    [signals.cryptoDeposit,"override_crypto","cryptoDeposit","You were asked to deposit or transfer cryptocurrency."],
    [signals.taskJobMoneyTransfer,"override_task","taskJobMoneyTransfer","The role involves moving money or topping up an account to earn — a classic task-scam structure."],
    [signals.credentialOrSoftwareRequest,"override_cred","credentialOrSoftwareRequest","You were asked to install software, open a protected file, or hand over login details."],
    [signals.fakeCheckOrOverpayment,"override_fake_check","fakeCheckOrOverpayment","You were sent (or promised) a cheque or payment to deposit and spend or pass on — the cheque bounces later and the money you sent is gone."],
    [signals.reshippingOrPackageHandling,"override_reshipping","reshippingOrPackageHandling","The job is receiving and forwarding parcels from home — reshipping roles are commonly used to move goods bought with stolen cards."],
    [signals.moneyMuleProcessing,"override_mule","moneyMuleProcessing","The job is receiving money into your own account and passing it on — this is money-mule work, which can leave you legally liable."],
  ];
  for (const [hit,id,key,msg] of overrides) if (hit) concerning.push({ id, explanation: `${msg}${quote(key)}` });

  const officialDom = domainOf(input.companyWebsite);
  const emailDom = domainOf(input.email);
  const linkDom = domainOf(input.applicationLink);
  const contactDoms = [...new Set([emailDom, linkDom].filter((d): d is string => Boolean(d)))];
  // Every other email/link found in the message or screenshots.
  const extraDoms = [
    ...new Set(
      [...(input.extraEmails ?? []), ...(input.extraLinks ?? [])]
        .map(domainOf)
        .filter((d): d is string => Boolean(d) && !contactDoms.includes(d!))
    ),
  ];
  const allDoms = [...contactDoms, ...extraDoms];
  const isWebmail = (d: string) => WEBMAIL_DOMAINS.has(registrableDomain(d));
  const isNeutral = (d: string) => NEUTRAL_PLATFORMS.has(registrableDomain(d));
  const isChatApp = (d: string) => CHAT_APP_DOMAINS.has(registrableDomain(d)) || CHAT_APP_DOMAINS.has(d);
  const companyClaim = input.claimedCompany || signals.companyNamed;

  if (officialDom || contactDoms.length) {
    checks_run.push(
      officialDom
        ? `Contact domains against the official site (${officialDom})`
        : "Contact email/link domains (no official site provided)"
    );
  }

  if (officialDom && contactDoms.length) {
    let anyMatch = false;
    for (const contactDom of contactDoms) {
      if (isLookalike(contactDom, officialDom)) {
        concerning.push({
          id: `override_lookalike_${contactDom}`,
          explanation: `The contact domain "${contactDom}" imitates the company's site "${officialDom}".`,
        });
      } else if (normalise(registrableDomain(contactDom)) === normalise(registrableDomain(officialDom))) {
        anyMatch = true;
      } else if (isLikelyAgencyDomain(contactDom)) {
        softExtra.push({
          id: `agency_contact_${contactDom}`,
          explanation:
            `The contact domain "${contactDom}" looks like a third-party recruiter or jobs platform, not the hiring company "${officialDom}". That can be legitimate — still verify the assignment through the company's official channels, not any link in the message.`,
        });
      } else {
        concerning.push({
          id: `strong_domain_mismatch_${contactDom}`,
          explanation: isWebmail(contactDom)
            ? `"${contactDom}" is a free personal email service, not the company's domain "${officialDom}" — company recruiters normally write from their work address.`
            : `The email/link domain "${contactDom}" doesn't match the company's site "${officialDom}".`,
        });
      }
    }
    // Other contacts in the message: lookalikes are critical, other unrelated
    // domains are context only (messages often carry incidental links).
    const otherDoms: string[] = [];
    for (const d of extraDoms) {
      if (isLookalike(d, officialDom))
        concerning.push({
          id: `override_lookalike_${d}`,
          explanation: `Another contact in the message, "${d}", imitates the company's site "${officialDom}".`,
        });
      else if (
        normalise(registrableDomain(d)) !== normalise(registrableDomain(officialDom)) &&
        !isNeutral(d) && !isChatApp(d) && !isLikelyAgencyDomain(d)
      )
        otherDoms.push(d);
    }
    if (otherDoms.length)
      softExtra.push({
        id: "other_domains_mismatch",
        explanation: `The message also points to ${otherDoms.map((d) => `"${d}"`).join(", ")}, which ${otherDoms.length > 1 ? "don't" : "doesn't"} match the company's site "${officialDom}".`,
      });
    if (anyMatch && !concerning.some((c) => c.id.startsWith("override_lookalike")))
      positive.push({ id: "domain_match", explanation: "At least one contact domain matches the company's official site." });
  } else if (!officialDom && contactDoms.length) {
    unverified.push({
      id: "no_official_domain",
      explanation: "You didn't provide the company's official website, so we couldn't confirm the email/link domain.",
    });
  }

  // Email and application-link domains disagree with each other
  if (
    emailDom && linkDom && !isChatApp(linkDom) && !isNeutral(linkDom) &&
    normalise(registrableDomain(emailDom)) !== normalise(registrableDomain(linkDom))
  ) {
    if (!isLookalike(emailDom, linkDom)) {
      softExtra.push({
        id: "contact_domains_disagree",
        explanation: `The sender's email domain ("${emailDom}") and the application link domain ("${linkDom}") don't match each other.`,
      });
    }
  }

  // Free webmail sender claiming to represent a company (no official site to
  // compare against — with one, the domain mismatch above already covers it).
  const webmailSenders = [emailDom, ...(input.extraEmails ?? []).map(domainOf)].filter(
    (d): d is string => Boolean(d) && isWebmail(d!)
  );
  if (!officialDom && companyClaim && webmailSenders.length) {
    softExtra.push({
      id: "webmail_sender",
      explanation: `The sender claims to represent "${companyClaim}" but writes from a free personal email service ("${webmailSenders[0]}"). Company recruiters normally use their work address — ask them to email you from it.`,
    });
  }

  // Claimed company name vs contact domains (only without an official site,
  // which is the stronger comparison). Purely string-based: we never assume
  // what the company's real domain is.
  const brands = brandKeys(companyClaim);
  const nameDoms = allDoms.filter((d) => !isWebmail(d) && !isNeutral(d) && !isChatApp(d));
  if (!officialDom && brands.length && nameDoms.length) {
    checks_run.push(`Contact domains against the company name "${companyClaim}"`);
    const verdicts = nameDoms.map((d) => [d, compareToBrand(d, brands)] as const);
    const lookalikes = verdicts.filter(([, v]) => v === "lookalike").map(([d]) => d);
    const unrelated = verdicts
      .filter(([d, v]) => v === "unrelated" && !isLikelyAgencyDomain(d))
      .map(([d]) => d);
    if (lookalikes.length)
      softExtra.push({
        id: "name_lookalike_pending",
        explanation: `The domain ${lookalikes.map((d) => `"${d}"`).join(", ")} contains the name "${companyClaim}" but isn't a plain company domain — scammers often register look-alikes like this. Find the company's real site yourself and add it to compare.`,
      });
    else if (unrelated.length && !verdicts.some(([, v]) => v === "match"))
      softExtra.push({
        id: "company_name_unrelated",
        explanation: `None of the contact domains (${unrelated.map((d) => `"${d}"`).join(", ")}) relate to the company they claim to represent ("${companyClaim}"). That can be a recruiting agency — or an impersonation.`,
      });
  }

  let hasHardOverride = concerning.some((c) => c.id.startsWith("override_"));

  // Link forensics: shorteners, punycode, hidden redirects, Safe Browsing.
  const linkChecks = await inspectLinks({
    applicationLink: input.applicationLink,
    extraLinks: input.extraLinks,
  });
  checks_run.push(...linkChecks.checks);
  concerning.push(...linkChecks.override);
  softExtra.push(...linkChecks.soft);
  // A redirect that lands on a lookalike of the official site is critical.
  for (const resolved of officialDom ? linkChecks.resolvedLinks : []) {
    const endDom = domainOf(resolved);
    if (endDom && isLookalike(endDom, officialDom!) && !concerning.some((c) => c.id === `override_lookalike_${endDom}`))
      concerning.push({
        id: `override_lookalike_${endDom}`,
        explanation: `The link forwards to "${endDom}", which imitates the company's site "${officialDom}".`,
      });
  }
  hasHardOverride = concerning.some((c) => c.id.startsWith("override_"));

  // STEP 2: STRONG SIGNALS
  const strong: Finding[] = [];
  strong.push(...linkChecks.strong);
  if (signals.platformSwitchPressure) strong.push(say("platform_switch","platformSwitchPressure","You were pushed to move to WhatsApp/Telegram quickly."));
  if (input.leftPlatform === "yes" && !signals.platformSwitchPressure)
    strong.push({
      id: "left_platform",
      explanation:
        "You were asked to continue off the original platform (for example LinkedIn → WhatsApp) — a common early scam move.",
    });
  if (input.leftPlatform === "yes") checks_run.push("Off-platform move you reported");
  if (signals.offerWithoutInterview) strong.push(say("no_interview","offerWithoutInterview","An offer or next step came with no real interview."));
  if (signals.sensitiveInfoRequest) strong.push(say("sensitive_info","sensitiveInfoRequest","You were asked for bank or identity details early on."));
  for (const c of concerning.filter((x) => x.id.startsWith("strong_domain_mismatch"))) strong.push(c);
  const nameLookalike = softExtra.findIndex((f) => f.id === "name_lookalike_pending");
  if (nameLookalike >= 0)
    strong.push({ ...softExtra.splice(nameLookalike, 1)[0], id: "company_name_lookalike" });
  const chatLinks = allDoms.filter(isChatApp);
  if (chatLinks.length && !signals.platformSwitchPressure && input.leftPlatform !== "yes")
    strong.push({
      id: "chat_app_link",
      explanation: `The message includes a direct WhatsApp/Telegram-style chat link ("${chatLinks[0]}") — moving you off the original platform is a common early scam move.`,
    });

  const ageDomains = [
    ...new Set(
      allDoms.filter((d) => !isWebmail(d) && !isNeutral(d) && !isChatApp(d)).map(registrableDomain)
    ),
  ].slice(0, 5);
  if (ageDomains.length) checks_run.push("Domain registration age (via public RDAP records)");
  const ages = await Promise.all(ageDomains.map(domainAgeDays));
  ageDomains.forEach((d, i) => {
    const age = ages[i];
    if (age !== null && age < 30)
      strong.push({ id: `new_domain_${d}`, explanation: `The domain "${d}" was registered ${age} days ago.` });
  });

  let liSoft: Finding[] = [];
  const hasLinkedInAnswers = Boolean(
    input.linkedin && Object.values(input.linkedin).some((v) => v !== undefined && v !== "")
  );
  if (hasLinkedInAnswers) {
    checks_run.push("LinkedIn profile answers you reported");
    const li = scoreLinkedIn(
      { ...input.linkedin, claimedHiringCompany: input.claimedCompany, claimsSeniorRole: signals.claimsSeniorRole }
    );
    strong.push(...li.strong);
    positive.push(...li.positive);
    liSoft = li.soft;
  } else if (isLinkedIn) {
    checks_run.push("LinkedIn as the contact channel (no profile answers filled in)");
  }
  for (const s of strong) if (!concerning.some((c) => c.id === s.id)) concerning.push(s);
  const strongCount = strong.length;

  // STEP 3: SOFT / BLEND
  const softHits =
    [signals.vagueRoleHighPay, signals.genericMassMessage, signals.urgencyOrSecrecy].filter(Boolean).length +
    liSoft.length +
    softExtra.length;
  for (const s of [...liSoft, ...softExtra])
    if (!concerning.some((c) => c.id === s.id)) concerning.push(s);
  for (const [flag, id, key, msg] of [
    [signals.vagueRoleHighPay, "soft_vague_pay", "vagueRoleHighPay", "High pay for a vaguely described role."],
    [signals.genericMassMessage, "soft_generic", "genericMassMessage", "The message reads like a generic mass send, not tailored to you."],
    [signals.urgencyOrSecrecy, "soft_urgency", "urgencyOrSecrecy", "There's unusual urgency or secrecy."],
  ] as Array<[boolean | undefined, string, keyof Signals, string]>)
    if (flag) concerning.push({ id, explanation: `${msg}${quote(key)}` });
  (signals.couldNotDetermine ?? []).forEach((c, i) =>
    unverified.push({ id: `llm_unverified_${i}`, explanation: c })
  );
  if (signals.classifierFailed)
    unverified.push({
      id: "classifier_unavailable",
      explanation:
        "The AI wording check couldn't run this time (temporary service issue). Try scanning again — domain and profile checks below still apply.",
    });

  let risk_level: RiskLevel;
  if (hasHardOverride)
    risk_level =
      signals.cryptoDeposit ||
      signals.credentialOrSoftwareRequest ||
      concerning.some(
        (c) => c.id.startsWith("override_lookalike") || c.id === "override_safebrowsing"
      )
        ? "critical_risk"
        : "high_risk";
  else if (strongCount >= 2) risk_level = "high_risk";
  else if (strongCount === 1) risk_level = "some_concerns";
  else {
    const cov = [input.email, input.applicationLink, input.companyWebsite, input.linkedin].filter(Boolean).length;
    const hasContent = Boolean(input.message?.trim()) || Boolean(input.hasImage);
    const thinText =
      !input.hasImage &&
      cov === 0 &&
      concerning.length === 0 &&
      (input.message?.trim().length ?? 0) < 40;
    if (!hasContent || thinText) risk_level = "insufficient_evidence";
    else if (softHits >= 2) risk_level = "some_concerns";
    else risk_level = signals.classifierFailed ? "insufficient_evidence" : "low_apparent_risk";
  }

  const coverage = [
    input.email,
    input.applicationLink,
    input.companyWebsite,
    input.linkedin,
    input.claimedCompany,
  ].filter(Boolean).length;
  let confidence: Confidence;
  if (risk_level === "high_risk" || risk_level === "critical_risk")
    confidence = coverage >= 2 ? "high" : "medium";
  else if (risk_level === "insufficient_evidence") confidence = "low";
  else confidence = coverage >= 2 ? "medium" : "low";

  const advice = buildGuidance(risk_level, isLinkedIn, {
    classifierFailed: Boolean(signals.classifierFailed),
    coverage,
    harmDone: input.harmDone,
  });

  return {
    risk_level,
    confidence,
    is_linkedin: isLinkedIn,
    findings: { concerning, positive, unverified },
    recommended_action: advice.summary,
    guidance: { do: advice.do, dont: advice.dont },
    checks_run,
    classifier_failed: Boolean(signals.classifierFailed) || undefined,
    predicted_next: predictNextMove(risk_level, signals, concerning),
    suggested_reply: buildSuggestedReply(risk_level, input, officialDom),
    missing_info: buildMissingInfo(risk_level, confidence, { ...input, claimedCompany: companyClaim }, hasLinkedInAnswers),
  };
}

/** Deterministic copy-paste reply matched to the verdict. For dangerous
 * verdicts the advice is silence, with a firm exit script for people already
 * mid-conversation who feel they must send something. */
function buildSuggestedReply(
  level: RiskLevel,
  input: UserInput,
  officialDom?: string
): SuggestedReply | undefined {
  const harmed = input.harmDone && input.harmDone !== "none";
  if (level === "critical_risk" || level === "high_risk" || harmed) {
    return {
      mode: "dont_reply",
      note: harmed
        ? "Don't negotiate or explain — anything you send will be used to keep you engaged. If you want to close the conversation before blocking, send only this:"
        : "The safest reply is no reply — answering confirms you're a live, reachable target. Block and report instead. If you're mid-conversation and want to close it first, send only this:",
      text: "I won't be continuing with this process, and I don't consent to further contact. Please delete my details.",
    };
  }
  if (level === "some_concerns") {
    const domainAsk = officialDom
      ? `from your company email address (@${officialDom})`
      : "from your company's official email domain";
    return {
      mode: "verify",
      note: "A verification request a real recruiter can meet in minutes — and a scammer usually won't. Send it and judge the reaction: deflection or urgency is your answer.",
      text: `Before we go any further, could you resend the role details ${domainAsk} and set up a short video call? I don't move to other messaging apps or share personal documents until a role is verified.`,
    };
  }
  if (level === "low_apparent_risk") {
    return {
      mode: "verify",
      note: "Nothing alarming was found, but a real recruiter won't mind you verifying — this result isn't proof the role is real.",
      text: `Thanks for reaching out. Before I proceed, could you point me to this role on your official careers page${officialDom ? ` (${officialDom})` : ""} or confirm the details from your company email address?`,
    };
  }
  return undefined;
}

/** Specific inputs that would firm up a thin verdict, most useful first.
 * Drives the "add these and re-scan" panel instead of generic advice. */
function buildMissingInfo(
  level: RiskLevel,
  confidence: Confidence,
  input: UserInput,
  hasLinkedInAnswers: boolean
): string[] | undefined {
  if (level !== "insufficient_evidence" && confidence !== "low") return undefined;
  const missing: string[] = [];
  if (!input.hasImage && (input.message?.trim().length ?? 0) < 120)
    missing.push("The full message or conversation — not just a snippet");
  if (!input.email) missing.push("The sender's email address (from the From: line or their signature)");
  if (!input.applicationLink) missing.push("Any link they sent — application, booking, or portal");
  if (!input.companyWebsite)
    missing.push("The company's official website, so we can compare domains");
  const isLinkedIn = input.contactSource === "linkedin" || Boolean(input.linkedin);
  if (isLinkedIn && !hasLinkedInAnswers)
    missing.push("Quick LinkedIn profile answers — verification badge, posts, mutual connections");
  if (!input.claimedCompany) missing.push("The company name they claim to represent");
  return missing.length ? missing.slice(0, 4) : undefined;
}

/** Deterministic "their likely next move" for concerning verdicts — turns a
 * one-time verdict into a warning the user can recognise when it happens. */
function predictNextMove(
  level: RiskLevel,
  signals: Signals,
  concerning: Finding[]
): string | undefined {
  if (level !== "some_concerns" && level !== "high_risk" && level !== "critical_risk")
    return undefined;
  const has = (prefix: string) => concerning.some((c) => c.id.startsWith(prefix));

  if (signals.fakeCheckOrOverpayment)
    return "Expect the cheque to \u201Cclear\u201D in your balance, then instructions to buy equipment from their \u201Capproved vendor\u201D or send back the extra. Days later the cheque bounces and your bank takes the full amount back from you.";
  if (signals.moneyMuleProcessing)
    return "Expect payments to start arriving in your account with instructions to forward them (often via crypto or gift cards) minus a \u201Ccommission\u201D. The money is usually stolen — your account can be frozen and you can be held responsible.";
  if (signals.reshippingOrPackageHandling)
    return "Expect parcels to arrive with prepaid labels to re-send abroad, and a promised first paycheck that never comes. The goods are usually bought with stolen cards, and your address is on every shipment.";
  if (signals.taskJobMoneyTransfer || signals.cryptoDeposit)
    return "If this follows the task-scam script, expect small early \u201Cpayouts\u201D and a growing in-app balance — then a demand to deposit your own money (usually crypto) to \u201Cunlock\u201D withdrawals. That deposit is the theft.";
  if (signals.paymentOrEquipmentRequest)
    return "Expect an invoice or payment link for equipment, training, or onboarding, with a promise of reimbursement after you pay. The reimbursement never comes — payment requests are the point of the approach.";
  if (signals.credentialOrSoftwareRequest)
    return "Expect follow-up pressure to install the software or open the file quickly, often framed as an \u201Cassessment\u201D. Doing so typically hands over account access or installs malware.";
  if (has("override_lookalike") || has("strong_domain_mismatch") || has("link_"))
    return "Expect the fake site to present a convincing application or login form that captures your personal details, ID documents, or account credentials.";
  if (signals.platformSwitchPressure || has("left_platform") || has("chat_app_link"))
    return "Once the chat moves to WhatsApp or Telegram, expect a fast-moving \u201Chiring process\u201D: a no-interview offer, then a request for personal details, an upfront payment, or a crypto top-up.";
  if (signals.offerWithoutInterview || signals.sensitiveInfoRequest)
    return "Expect an urgent push to \u201Ccomplete onboarding\u201D: bank details for payroll, ID documents, or a payment — before any real interview or contract exists.";
  return "Expect escalating urgency and a request that costs you something — money, documents, or account access. That request is the moment to stop.";
}

function buildGuidance(
  level: RiskLevel,
  isLinkedIn: boolean,
  opts: {
    classifierFailed: boolean;
    coverage: number;
    harmDone?: "none" | "money" | "id" | "both";
  }
): { summary: string; do: string[]; dont: string[] } {
  const reportOnLinkedIn = isLinkedIn
    ? "On LinkedIn: More → Report (you can report without notifying them)"
    : null;

  const harm = opts.harmDone && opts.harmDone !== "none" ? opts.harmDone : null;
  if (harm) {
    const money = harm === "money" || harm === "both";
    const id = harm === "id" || harm === "both";
    return {
      summary: money
        ? "If money already moved, stop contact and report quickly — recovery is hard, especially with crypto."
        : "If you already shared identity documents, treat this as a security incident and lock down accounts.",
      do: [
        money ? "Contact your bank / card issuer and say it may be fraud" : null,
        money ? "Report at IC3.gov and ReportFraud.ftc.gov (or your local equivalent)" : null,
        id ? "Monitor credit and change passwords on email and financial accounts" : null,
        id ? "Assume your documents may be reused — be alert for new account attempts" : null,
        reportOnLinkedIn,
        "Keep copies of messages, wallets, and transaction IDs for the report",
      ].filter((x): x is string => Boolean(x)),
      dont: [
        "Don't send more money, crypto, or documents to 'unlock' or 'recover' funds",
        "Don't click links or install software from follow-up messages",
        "Don't stay in chat with them — end contact",
      ],
    };
  }

  switch (level) {
    case "critical_risk":
    case "high_risk":
      return {
        summary:
          "Stop engaging with this approach. Verify anything that still looks real only through channels you find yourself.",
        do: [
          "Find the company yourself (search / official site) and contact careers or HR that way",
          reportOnLinkedIn,
          "Keep a copy of the message if you may report it later",
        ].filter((x): x is string => Boolean(x)),
        dont: [
          "Don't reply, click links, or open attachments from the message",
          "Don't send money, crypto, ID documents, passwords, or one-time codes",
          "Don't move the chat to WhatsApp, Telegram, or SMS because they asked",
        ],
      };
    case "some_concerns":
      return {
        summary:
          "Treat this carefully — verify independently before you share anything or click links.",
        do: [
          "Check the company on its official website (not a link they sent)",
          "Prefer a corporate email domain or a video call you set up",
          reportOnLinkedIn && "If it still feels wrong, report the LinkedIn message (More → Report)",
        ].filter((x): x is string => Boolean(x)),
        dont: [
          "Don't click application or calendar links from the message yet",
          "Don't share bank details, ID, or login credentials",
          "Don't pay for equipment, training, or 'onboarding' fees",
        ],
      };
    case "low_apparent_risk":
      return {
        summary:
          "Looks clearer based on what you provided — that still isn't proof the role is real.",
        do: [
          "Confirm the recruiter and role via the company's official careers page or phone",
          "Use contact details you find yourself, not only what was in the message",
        ],
        dont: [
          "Don't treat this result as confirmation the opportunity is genuine",
          "Don't skip checks because nothing looked suspicious",
          "Don't share sensitive personal info until you've verified independently",
        ],
      };
    default:
      if (opts.classifierFailed) {
        return {
          summary:
            opts.coverage > 0
              ? "The AI wording check failed this time, so we can't clear or escalate based on the message text. Hit Scan again in a moment — your other details are already filled in."
              : "The AI wording check failed this time. Try scanning again in a moment. Adding an email, link, or company website also helps if the wording check is unavailable.",
          do: [
            "Scan again in a moment",
            opts.coverage === 0 ? "Add a sender email, link, or company website if you have one" : null,
          ].filter((x): x is string => Boolean(x)),
          dont: [
            "Don't assume the approach is safe just because this scan couldn't finish",
            "Don't click links or send documents while you're waiting",
          ],
        };
      }
      return {
        summary:
          "There wasn't enough here to assess. Paste the full message and add the sender's email or the application link for a useful check.",
        do: [
          "Paste the full message (not a short snippet)",
          "Add the sender's email, a link they sent, or the company website",
        ],
        dont: [
          "Don't assume no result means low risk",
          "Don't reply or click links until you've got a clearer scan",
        ],
      };
  }
}
