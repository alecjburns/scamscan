import { Report, Finding, Signals, UserInput, RiskLevel, Confidence, SuggestedReply, Scenario } from "./types";
import { levenshtein, registrableDomain } from "./domains";
import { brandImpersonation } from "./brands";
import { resolveScenario, SCENARIO_COPY } from "./scenarios";
import { scoreLinkedIn } from "./linkedin";
import { isLikelyAgencyDomain } from "./agencies";
import { inspectLinks } from "./links";
import { CHAT_APP_DOMAINS, NEUTRAL_PLATFORMS, WEBMAIL_DOMAINS } from "./webmail";

const normalise = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");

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
  const quick = Boolean(signals.quickCheck);
  const scenario: Scenario = quick ? "other" : resolveScenario(signals, input);
  const isJob = scenario === "job";
  const copy = SCENARIO_COPY[scenario];
  const checks_run: string[] = ["The text of the message you pasted"];
  if (quick) checks_run[0] = "Quick check of the link, email address or phone number you pasted (no message wording to analyse)";
  else if (!signals.classifierFailed) checks_run[0] = copy.wordingCheck;
  else checks_run.push("Message-content classifier (unavailable this time)");

  const ev = signals.evidence ?? {};
  const quote = (key: keyof Signals) => {
    const q = ev[key as string];
    return q ? ` (\u201C${q}\u201D)` : "";
  };
  const say = (id: string, key: keyof Signals, fb: string): Finding =>
    ({ id, explanation: `${fb}${quote(key)}` });

  // STEP 1: HARD OVERRIDES
  // Combinations that are near-certain on their own (they fire instead of
  // their component signals being counted as strong).
  const familyMoney = Boolean(signals.relativeNewNumber && signals.urgentMoneyRequest);
  const changedBankUrgent = Boolean(
    signals.changedBankDetails &&
      (signals.urgencyOrSecrecy || signals.executiveImpersonation || signals.urgentMoneyRequest || signals.cannotCallOrVerify)
  );
  const payFirstNoProtection = Boolean(signals.payBeforeReceiving && signals.bankTransferPressure);
  const urgentCallback = Boolean(
    signals.unexpectedChargeCallback && (signals.urgencyOrSecrecy || signals.fineOrPenaltyThreat)
  );
  const overrides: Array<[boolean|undefined, string, keyof Signals, string]> = [
    [urgentCallback,"override_charge_callback","unexpectedChargeCallback","It reports a charge you may not recognise and presses you to phone a number quickly. The number usually leads to the scammer, who then asks for remote access or bank details."],
    [signals.safeAccountTransfer,"override_safe_account","safeAccountTransfer","You were told to move money to a \u201Csafe\u201D account, or to hand over your card, PIN or cash. No bank or police force ever asks for this."],
    [signals.blackmailThreat,"override_blackmail","blackmailThreat","This is blackmail: a threat to expose or harm you unless you pay or do what they say."],
    [signals.verificationCodeRequest,"override_verification_code","verificationCodeRequest","You were asked to pass on a verification code. That code lets them into one of your accounts, or opens one in your name."],
    [signals.moneyRecoveryOffer,"override_recovery","moneyRecoveryOffer","You were offered help getting back money lost to a scam. Unsolicited recovery offers are usually a second scam aimed at the same people."],
    [signals.onlineContactMoneyRequest,"override_online_contact_money","onlineContactMoneyRequest","Someone you know only online is asking for money, or hinting that they need it \u2014 the central move in romance scams."],
    [signals.checkerManipulation,"override_checker_manipulation","checkerManipulation","The message contains text written to fool scam checkers. A genuine sender has no reason to do that."],
    [payFirstNoProtection,"override_pay_first","payBeforeReceiving","You're asked to pay before you've seen or received the item, by a method with no buyer protection."],
    [signals.paymentOrEquipmentRequest,"override_payment","paymentOrEquipmentRequest", isJob
      ? "You were asked to pay for equipment or fees up front — a hallmark of recruitment fraud."
      : "You were asked to pay a fee up front — a hallmark of advance-fee fraud."],
    [signals.cryptoDeposit,"override_crypto","cryptoDeposit","You were asked to deposit or transfer cryptocurrency."],
    [signals.taskJobMoneyTransfer,"override_task","taskJobMoneyTransfer", isJob
      ? "The role involves moving money or topping up an account to earn — a classic task-scam structure."
      : "This involves topping up or moving money to earn from \u201Ctasks\u201D — a classic task-scam structure."],
    [signals.credentialOrSoftwareRequest,"override_cred","credentialOrSoftwareRequest","You were asked to install software, open a protected file, or hand over login details."],
    [signals.fakeCheckOrOverpayment,"override_fake_check","fakeCheckOrOverpayment","You were sent (or promised) a cheque or payment to deposit and spend or pass on — the cheque bounces later and the money you sent is gone."],
    [signals.reshippingOrPackageHandling,"override_reshipping","reshippingOrPackageHandling", isJob
      ? "The job is receiving and forwarding parcels from home — reshipping roles are commonly used to move goods bought with stolen cards."
      : "You'd be receiving and forwarding parcels from home — reshipping is commonly used to move goods bought with stolen cards."],
    [signals.moneyMuleProcessing,"override_mule","moneyMuleProcessing", isJob
      ? "The job is receiving money into your own account and passing it on — this is money-mule work, which can leave you legally liable."
      : "You'd be receiving money into your own account and passing it on — this is money-mule activity, which can leave you legally liable."],
    [signals.withdrawalFeeToRelease,"override_withdrawal_fee","withdrawalFeeToRelease","You were asked to pay a fee, tax, or deposit before you can withdraw your money. Genuine platforms deduct fees from the balance — paying to \u201Crelease\u201D funds is the core of investment scams, and the funds never come."],
    [signals.cardOrCodeToReceivePayment,"override_code_to_receive","cardOrCodeToReceivePayment","You were asked for card details, a code, or bank login \u201Cto receive\u201D a payment. Receiving money never needs these — this is how accounts get emptied."],
    [signals.fakePaymentConfirmation,"override_fake_payment","fakePaymentConfirmation","There's a \u201Cpayment confirmation\u201D, \u201Cfunds on hold\u201D notice, or overpayment story. Marketplaces don't email you to release money — check your balance in the app or your bank yourself."],
    [signals.giftCardPurchase,"override_gift_cards","giftCardPurchase","You were asked to buy gift cards or vouchers and send the codes. No genuine employer, business, relative, or authority asks for payment this way — once the codes are shared the money is gone."],
    [changedBankUrgent,"override_changed_bank_urgent","changedBankDetails","A payment request comes with new or changed bank details plus urgency, secrecy, or a \u201Cboss\u201D asking — the classic invoice-redirection scam. Confirm by phone on a number you already have before paying."],
    [familyMoney,"override_family_new_number","relativeNewNumber","Someone claiming to be a relative or friend on a new number is asking for money — the most common form of this scam. Call them on the number you already have before sending anything."],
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
  // "company" for jobs; neutral wording elsewhere.
  const org = isJob ? "company" : "organisation";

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
          explanation: `The contact domain "${contactDom}" imitates the ${org}'s site "${officialDom}".`,
        });
      } else if (normalise(registrableDomain(contactDom)) === normalise(registrableDomain(officialDom))) {
        anyMatch = true;
      } else if (isJob && isLikelyAgencyDomain(contactDom)) {
        softExtra.push({
          id: `agency_contact_${contactDom}`,
          explanation:
            `The contact domain "${contactDom}" looks like a third-party recruiter or jobs platform, not the hiring company "${officialDom}". That can be legitimate — still verify the assignment through the company's official channels, not any link in the message.`,
        });
      } else {
        concerning.push({
          id: `strong_domain_mismatch_${contactDom}`,
          explanation: isWebmail(contactDom)
            ? isJob
              ? `"${contactDom}" is a free personal email service, not the company's domain "${officialDom}" — company recruiters normally write from their work address.`
              : `"${contactDom}" is a free personal email service, not the organisation's domain "${officialDom}" — genuine organisations normally write from their own domain.`
            : `The email/link domain "${contactDom}" doesn't match the ${org}'s site "${officialDom}".`,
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
          explanation: `Another contact in the message, "${d}", imitates the ${org}'s site "${officialDom}".`,
        });
      else if (
        normalise(registrableDomain(d)) !== normalise(registrableDomain(officialDom)) &&
        !isNeutral(d) && !isChatApp(d) && !(isJob && isLikelyAgencyDomain(d))
      )
        otherDoms.push(d);
    }
    if (otherDoms.length)
      softExtra.push({
        id: "other_domains_mismatch",
        explanation: `The message also points to ${otherDoms.map((d) => `"${d}"`).join(", ")}, which ${otherDoms.length > 1 ? "don't" : "doesn't"} match the ${org}'s site "${officialDom}".`,
      });
    if (anyMatch && !concerning.some((c) => c.id.startsWith("override_lookalike")))
      positive.push({ id: "domain_match", explanation: `At least one contact domain matches the ${org}'s official site.` });
  } else if (!officialDom && contactDoms.length && !quick) {
    unverified.push({
      id: "no_official_domain",
      explanation: `You didn't provide the ${org}'s official website, so we couldn't confirm the email/link domain.`,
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
        explanation: `The sender's email domain ("${emailDom}") and the ${isJob ? "application " : ""}link domain ("${linkDom}") don't match each other.`,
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
      explanation: isJob
        ? `The sender claims to represent "${companyClaim}" but writes from a free personal email service ("${webmailSenders[0]}"). Company recruiters normally use their work address — ask them to email you from it.`
        : `The sender claims to represent "${companyClaim}" but writes from a free personal email service ("${webmailSenders[0]}"). Genuine organisations normally write from their own domain.`,
    });
  } else if (quick && webmailSenders.length) {
    checks_run.push("Whether the email address is a free personal email service");
    unverified.push({
      id: "webmail_address",
      explanation: `"${webmailSenders[0]}" is a free personal email service — anyone can create an address there in minutes, so it can't tell you who's behind it. Be wary if it claims to be a business, bank, or official body.`,
    });
  }

  // Claimed company name vs contact domains (only without an official site,
  // which is the stronger comparison). Purely string-based: we never assume
  // what the company's real domain is.
  const brands = brandKeys(companyClaim);
  const nameDoms = allDoms.filter((d) => !isWebmail(d) && !isNeutral(d) && !isChatApp(d));
  if (!officialDom && brands.length && nameDoms.length) {
    checks_run.push(`Contact domains against the ${org} name "${companyClaim}"`);
    const verdicts = nameDoms.map((d) => [d, compareToBrand(d, brands)] as const);
    const lookalikes = verdicts.filter(([, v]) => v === "lookalike").map(([d]) => d);
    const unrelated = verdicts
      .filter(([d, v]) => v === "unrelated" && !(isJob && isLikelyAgencyDomain(d)))
      .map(([d]) => d);
    if (lookalikes.length)
      softExtra.push({
        id: "name_lookalike_pending",
        explanation: `The domain ${lookalikes.map((d) => `"${d}"`).join(", ")} contains the name "${companyClaim}" but isn't a plain ${org} domain — scammers often register look-alikes like this. Find the ${org}'s real site yourself and add it to compare.`,
      });
    else if (unrelated.length && !verdicts.some(([, v]) => v === "match"))
      softExtra.push({
        id: "company_name_unrelated",
        explanation: `None of the contact domains (${unrelated.map((d) => `"${d}"`).join(", ")}) relate to the ${org} they claim to represent ("${companyClaim}"). ${isJob ? "That can be a recruiting agency — or an impersonation." : "That can have an innocent explanation — or be an impersonation."}`,
      });
  }

  // Well-known brands (PayPal, Royal Mail, banks…) imitated by a contact
  // domain — checked against a curated list of the brands' own domains.
  const brandStrong: Finding[] = [];
  const brandCandidates = allDoms.filter(
    (d) => !isWebmail(d) && !isChatApp(d) && !(officialDom && normalise(registrableDomain(d)) === normalise(registrableDomain(officialDom)))
  );
  if (brandCandidates.length) {
    checks_run.push("Domains against well-known brands that scammers imitate");
    for (const d of brandCandidates) {
      const hit = brandImpersonation(d);
      if (!hit || concerning.some((c) => c.id === `override_lookalike_${d}`)) continue;
      if (hit.kind === "typo")
        concerning.push({
          id: `override_brand_lookalike_${d}`,
          explanation: `"${d}" is a misspelling of ${hit.brand}'s name, but isn't one of ${hit.brand}'s own domains — a deliberate imitation.`,
        });
      else
        brandStrong.push({
          id: `brand_name_in_domain_${d}`,
          explanation: `"${d}" uses the name ${hit.brand} but isn't one of ${hit.brand}'s own domains — scam sites often borrow a brand name like this.`,
        });
    }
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
  for (const resolved of linkChecks.resolvedLinks) {
    const endDom = domainOf(resolved);
    if (!endDom) continue;
    // A redirect that lands on a lookalike of the official site is critical.
    if (officialDom && isLookalike(endDom, officialDom)) {
      if (!concerning.some((c) => c.id === `override_lookalike_${endDom}`))
        concerning.push({
          id: `override_lookalike_${endDom}`,
          explanation: `The link forwards to "${endDom}", which imitates the ${org}'s site "${officialDom}".`,
        });
      continue;
    }
    const hit = brandImpersonation(endDom);
    if (hit?.kind === "typo" && !concerning.some((c) => c.id === `override_brand_lookalike_${endDom}`))
      concerning.push({
        id: `override_brand_lookalike_${endDom}`,
        explanation: `The link forwards to "${endDom}", a misspelling of ${hit.brand}'s name that isn't one of ${hit.brand}'s own domains.`,
      });
    else if (hit?.kind === "name" && !brandStrong.some((f) => f.id === `brand_name_in_domain_${endDom}`))
      brandStrong.push({
        id: `brand_name_in_domain_${endDom}`,
        explanation: `The link forwards to "${endDom}", which uses the name ${hit.brand} but isn't one of ${hit.brand}'s own domains.`,
      });
  }
  hasHardOverride = concerning.some((c) => c.id.startsWith("override_"));

  // STEP 2: STRONG SIGNALS
  const strong: Finding[] = [];
  strong.push(...linkChecks.strong, ...brandStrong);
  if (signals.platformSwitchPressure) strong.push(say("platform_switch","platformSwitchPressure","You were pushed to move to WhatsApp/Telegram quickly."));
  if (input.leftPlatform === "yes" && !signals.platformSwitchPressure)
    strong.push({
      id: "left_platform",
      explanation: isJob
        ? "You were asked to continue off the original platform (for example LinkedIn → WhatsApp) — a common early scam move."
        : "You were asked to continue off the original platform or app — a common early scam move, and it removes that platform's protections.",
    });
  if (input.leftPlatform === "yes") checks_run.push("Off-platform move you reported");
  if (signals.offerWithoutInterview) strong.push(say("no_interview","offerWithoutInterview","An offer or next step came with no real interview."));
  if (signals.sensitiveInfoRequest) strong.push(say("sensitive_info","sensitiveInfoRequest","You were asked for bank or identity details early on."));

  // Scenario signals (rental, marketplace, delivery, family, investment, business).
  const scenarioStrong: Array<[boolean | undefined, string, keyof Signals, string]> = [
    [signals.upfrontDepositBeforeViewing, "rental_deposit_before_viewing", "upfrontDepositBeforeViewing",
      "You're asked for a deposit or holding fee before you've viewed the property or signed anything. Genuine landlords and agents let you see it first."],
    [signals.landlordCannotShow, "rental_cannot_view", "landlordCannotShow",
      "The landlord or agent can't show you the property (abroad, away, keys \u201Cposted\u201D) — a common rental-scam story to stop you checking it exists or is theirs."],
    [signals.courierChosenByBuyer, "marketplace_buyer_courier", "courierChosenByBuyer",
      "They insist on a courier or shipping service they choose, or a fee to arrange it — used to send fake \u201Ccourier\u201D payment links or take the item without paying."],
    [signals.offPlatformPayment, "marketplace_off_platform", "offPlatformPayment",
      "They want to pay or talk outside the marketplace's own checkout or chat — which removes its buyer and seller protection."],
    [signals.smallFeeViaLink, "delivery_fee_link", "smallFeeViaLink",
      "A small redelivery, toll, customs, or parcel fee to pay through a link. These texts are one of the most common phishing scams — the small fee is bait for your card details."],
    [signals.fineOrPenaltyThreat, "threat_of_penalty", "fineOrPenaltyThreat",
      "There's a threat of fines, penalties, legal action, or suspension if you don't act quickly — pressure meant to stop you checking."],
    [!familyMoney && signals.relativeNewNumber, "family_new_number", "relativeNewNumber",
      "The sender says they're a relative or friend on a new number. That can be true, but it's also how impersonation scams start — check with them on the number you already have."],
    [!familyMoney && signals.urgentMoneyRequest, "urgent_money_request", "urgentMoneyRequest",
      "You're asked to send money or pay a bill on someone's behalf, urgently."],
    [signals.cannotCallOrVerify, "cannot_call", "cannotCallOrVerify",
      "They avoid a phone or video call, or give reasons you can't check who they are."],
    [signals.investmentPlatformSteering, "investment_platform_steering", "investmentPlatformSteering",
      "Someone you met online is steering you to a crypto, trading, or investment platform — the opening move of investment and romance scams."],
    [signals.guaranteedReturns, "guaranteed_returns", "guaranteedReturns",
      "Returns are promised as guaranteed, risk-free, or unrealistically high. Real investments can't promise that."],
    [!changedBankUrgent && signals.changedBankDetails, "changed_bank_details", "changedBankDetails",
      "The payment comes with new or changed bank details. Always confirm a bank change by phone, using a number you already have — not one in the message."],
    [signals.executiveImpersonation, "boss_impersonation", "executiveImpersonation",
      "The sender claims to be your boss, a director, or a senior colleague asking for a payment or favour — a common impersonation. Check with them directly."],
  ];
  scenarioStrong.push(
    [signals.accountProblemLink, "account_problem_link", "accountProblemLink",
      "It claims a problem with (or refund on) an account and gives a link to sort it out. That is the standard way fake login and payment pages are sent."],
    [!urgentCallback && signals.unexpectedChargeCallback, "charge_callback", "unexpectedChargeCallback",
      "It reports a charge or renewal you may not recognise and gives a number to call. The number usually leads to the scammer, not the company."],
    [signals.prizeOrWindfall, "prize_windfall", "prizeOrWindfall",
      "You're told you've won, inherited, or been chosen for money or a prize you didn't ask for."],
    [signals.wrongNumberOpener, "wrong_number", "wrongNumberOpener",
      "A stranger who messaged \u201Cby mistake\u201D is keeping the chat going. It can be innocent, but it's also a common opening for romance and investment scams."],
    [!payFirstNoProtection && signals.payBeforeReceiving, "pay_before_receiving", "payBeforeReceiving",
      "You're asked to pay before you've seen or received the item."],
  );
  for (const [hit, id, key, msg] of scenarioStrong) if (hit) strong.push(say(id, key, msg));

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
    else if (quick && age !== null && age >= 365)
      positive.push({
        id: `established_domain_${d}`,
        explanation: `"${d}" was registered over ${Math.floor(age / 365)} year${age >= 730 ? "s" : ""} ago. Throwaway scam sites are usually much newer — but older domains can still be misused, so this doesn't make it safe.`,
      });
  });

  // Phone numbers can't be looked up — say so plainly.
  const phones = input.phones ?? [];
  if (phones.length) {
    checks_run.push(`Phone number${phones.length > 1 ? "s" : ""} (we can't look up who owns a number)`);
    unverified.push({
      id: "phone_unverifiable",
      explanation: `We can't verify who ${phones.length > 1 ? "these numbers belong" : `"${phones[0]}" belongs`} to — there's no reliable public lookup, and caller ID and sender names are easy to fake. Search the number online to see if others have reported it, and if it claims to be an organisation, contact them on a number you find yourself.`,
    });
    const premium = phones.filter((p) => /^(?:\+44\s*|0044\s*|0)(?:9|70)/.test(p.replace(/[\s().-]/g, "")) || /^(?:\+?1)?900/.test(p.replace(/[\s().-]/g, "")));
    if (premium.length)
      softExtra.push({
        id: "phone_premium_or_personal",
        explanation: `"${premium[0]}" looks like a premium-rate or \u201Cpersonal\u201D forwarding number — these can cost a lot to call and hide where the call goes. Don't call it back.`,
      });
  }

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
  // A "problem with your account/parcel" link on a site unrelated to the named
  // organisation is much stronger evidence than either fact alone.
  const unrelatedIdx = softExtra.findIndex((f) => f.id === "company_name_unrelated");
  if (unrelatedIdx >= 0 && (signals.accountProblemLink || signals.smallFeeViaLink))
    strong.push(softExtra.splice(unrelatedIdx, 1)[0]);
  for (const s of strong) if (!concerning.some((c) => c.id === s.id)) concerning.push(s);
  const strongCount = strong.length;

  // STEP 3: SOFT / BLEND
  const softSignals: Array<[boolean | undefined, string, keyof Signals, string]> = [
    [signals.vagueRoleHighPay, "soft_vague_pay", "vagueRoleHighPay", "High pay for a vaguely described role."],
    [signals.genericMassMessage, "soft_generic", "genericMassMessage", "The message reads like a generic mass send, not tailored to you."],
    [signals.urgencyOrSecrecy, "soft_urgency", "urgencyOrSecrecy", "There's unusual urgency or secrecy."],
    [signals.bankTransferPressure, "soft_bank_transfer", "bankTransferPressure", "They push for bank transfer or another payment method with no buyer protection — if it goes wrong, the money usually can't be recovered."],
  ];
  const softHits =
    softSignals.filter(([flag]) => flag).length +
    liSoft.length +
    softExtra.length;
  for (const s of [...liSoft, ...softExtra])
    if (!concerning.some((c) => c.id === s.id)) concerning.push(s);
  for (const [flag, id, key, msg] of softSignals)
    if (flag) concerning.push({ id, explanation: `${msg}${quote(key)}` });
  if (!quick)
    (signals.couldNotDetermine ?? []).forEach((c, i) =>
      unverified.push({ id: `llm_unverified_${i}`, explanation: c })
    );
  if (signals.classifierFailed && !quick)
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
      signals.withdrawalFeeToRelease ||
      signals.cardOrCodeToReceivePayment ||
      signals.safeAccountTransfer ||
      signals.blackmailThreat ||
      signals.verificationCodeRequest ||
      concerning.some(
        (c) =>
          c.id.startsWith("override_lookalike") ||
          c.id.startsWith("override_brand_lookalike") ||
          c.id === "override_safebrowsing"
      )
        ? "critical_risk"
        : "high_risk";
  else if (strongCount >= 2) risk_level = "high_risk";
  // One strong sign plus two or more pressure/wording signs.
  else if (strongCount === 1 && softSignals.filter(([flag]) => flag).length >= 2) risk_level = "high_risk";
  else if (strongCount === 1) risk_level = "some_concerns";
  else if (quick) {
    // Lookups alone can't clear a link, email or number — only the full
    // message can show what it's being used for.
    risk_level = softHits >= 2 ? "some_concerns" : "insufficient_evidence";
  } else {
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
  else confidence = coverage >= 2 && !quick ? "medium" : "low";

  const advice = buildGuidance(risk_level, isLinkedIn, scenario, {
    classifierFailed: Boolean(signals.classifierFailed),
    coverage,
    harmDone: input.harmDone,
    quick,
    hasPhone: phones.length > 0,
  });

  return {
    risk_level,
    confidence,
    is_linkedin: isLinkedIn,
    findings: { concerning, positive, unverified },
    recommended_action: advice.summary,
    guidance: { do: advice.do, dont: advice.dont },
    checks_run,
    classifier_failed: (!quick && Boolean(signals.classifierFailed)) || undefined,
    predicted_next: predictNextMove(risk_level, signals, concerning, scenario),
    suggested_reply: quick ? quickReply(risk_level, input) : buildSuggestedReply(risk_level, input, scenario, officialDom),
    missing_info: buildMissingInfo(risk_level, confidence, { ...input, claimedCompany: companyClaim }, hasLinkedInAnswers, scenario, quick),
    scenario,
    quick_check: quick || undefined,
  };
}

/** Quick checks have no conversation to reply into, so only the exit script
 * for dangerous results or harm already done. */
function quickReply(level: RiskLevel, input: UserInput): SuggestedReply | undefined {
  const harmed = input.harmDone && input.harmDone !== "none";
  if (level !== "critical_risk" && level !== "high_risk" && !harmed) return undefined;
  return {
    mode: "dont_reply",
    note: "The safest reply is no reply — answering confirms you're a live, reachable target. Block and report instead. If you're mid-conversation and want to close it first, send only this:",
    text: "I won't be continuing with this conversation, and I don't consent to further contact. Please delete my details.",
  };
}

/** Deterministic copy-paste reply matched to the verdict. For dangerous
 * verdicts the advice is silence, with a firm exit script for people already
 * mid-conversation who feel they must send something. */
function buildSuggestedReply(
  level: RiskLevel,
  input: UserInput,
  scenario: Scenario,
  officialDom?: string
): SuggestedReply | undefined {
  const harmed = input.harmDone && input.harmDone !== "none";
  const copy = SCENARIO_COPY[scenario];
  if (level === "critical_risk" || level === "high_risk" || harmed) {
    // Replying to a scam text (parcel, toll, fine) only confirms the number is live.
    if (["delivery_toll", "account_alert", "blackmail"].includes(scenario)) return undefined;
    return {
      mode: "dont_reply",
      note: harmed
        ? "Don't negotiate or explain — anything you send will be used to keep you engaged. If you want to close the conversation before blocking, send only this:"
        : "The safest reply is no reply — answering confirms you're a live, reachable target. Block and report instead. If you're mid-conversation and want to close it first, send only this:",
      text: scenario === "job"
        ? "I won't be continuing with this process, and I don't consent to further contact. Please delete my details."
        : "I won't be continuing with this conversation, and I don't consent to further contact. Please delete my details.",
    };
  }
  if (level === "some_concerns" && copy.someReply) {
    return {
      mode: "verify",
      note: copy.someReplyNote ?? "A verification request a genuine sender can meet easily. Deflection or urgency is your answer.",
      text: copy.someReply(officialDom),
    };
  }
  if (level === "low_apparent_risk" && copy.lowReply) {
    return {
      mode: "verify",
      note: `Nothing alarming was found, but a genuine sender won't mind you verifying — this result isn't proof ${copy.subject}.`,
      text: copy.lowReply(officialDom),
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
  hasLinkedInAnswers: boolean,
  scenario: Scenario,
  quick: boolean
): string[] | undefined {
  if (level !== "insufficient_evidence" && confidence !== "low") return undefined;
  const missing: string[] = [];
  if (quick) {
    missing.push("The full message this came in — the wording shows what it's really asking for");
    missing.push("Who it claims to be from (a company, bank, delivery firm, or person)");
    if (input.phones?.length) missing.push("Whether they called you, texted, or asked you to call them back");
    else if (!input.companyWebsite) missing.push("The official website of whoever it claims to be, so we can compare domains");
    return missing.slice(0, 4);
  }
  if (!input.hasImage && (input.message?.trim().length ?? 0) < 120)
    missing.push("The full message or conversation — not just a snippet");
  missing.push(...SCENARIO_COPY[scenario].missing(input));
  const isLinkedIn = input.contactSource === "linkedin" || Boolean(input.linkedin);
  if (isLinkedIn && !hasLinkedInAnswers)
    missing.splice(Math.min(missing.length, 3), 0, "Quick LinkedIn profile answers — verification badge, posts, mutual connections");
  return missing.length ? [...new Set(missing)].slice(0, 4) : undefined;
}

/** Deterministic "their likely next move" for concerning verdicts — turns a
 * one-time verdict into a warning the user can recognise when it happens. */
function predictNextMove(
  level: RiskLevel,
  signals: Signals,
  concerning: Finding[],
  scenario: Scenario
): string | undefined {
  if (level !== "some_concerns" && level !== "high_risk" && level !== "critical_risk")
    return undefined;
  const has = (prefix: string) => concerning.some((c) => c.id.startsWith(prefix));
  const isJob = scenario === "job";
  const P = SCENARIO_COPY;

  if (signals.blackmailThreat) return P.blackmail.predict;
  if (signals.safeAccountTransfer || signals.unexpectedChargeCallback || signals.accountProblemLink || signals.verificationCodeRequest)
    return P.account_alert.predict;
  if (signals.moneyRecoveryOffer || signals.prizeOrWindfall) return P.advance_fee.predict;
  if (signals.onlineContactMoneyRequest || signals.wrongNumberOpener) return P.romance_investment.predict;
  if (signals.withdrawalFeeToRelease || signals.investmentPlatformSteering || signals.guaranteedReturns)
    return P.romance_investment.predict;
  if (signals.cardOrCodeToReceivePayment || signals.fakePaymentConfirmation || signals.courierChosenByBuyer || signals.offPlatformPayment)
    return P.marketplace.predict;
  if (signals.giftCardPurchase)
    return "Expect a request to scratch off the codes and send photos of them, then a request for more cards. Once the codes are shared the money is gone and can't be traced back.";
  if (signals.changedBankDetails || signals.executiveImpersonation) return P.business_payment.predict;
  if (signals.relativeNewNumber) return P.family_impersonation.predict;
  if (signals.smallFeeViaLink) return P.delivery_toll.predict;
  if (signals.upfrontDepositBeforeViewing || signals.landlordCannotShow) return P.rental.predict;
  if (signals.fakeCheckOrOverpayment)
    return isJob
      ? "Expect the cheque to \u201Cclear\u201D in your balance, then instructions to buy equipment from their \u201Capproved vendor\u201D or send back the extra. Days later the cheque bounces and your bank takes the full amount back from you."
      : "Expect the payment to \u201Cclear\u201D in your balance, then a request to send back the extra or pay someone else. Days later it bounces and your bank takes the full amount back from you.";
  if (signals.moneyMuleProcessing)
    return "Expect payments to start arriving in your account with instructions to forward them (often via crypto or gift cards) minus a \u201Ccommission\u201D. The money is usually stolen — your account can be frozen and you can be held responsible.";
  if (signals.reshippingOrPackageHandling)
    return "Expect parcels to arrive with prepaid labels to re-send abroad, and a promised first paycheck that never comes. The goods are usually bought with stolen cards, and your address is on every shipment.";
  if (signals.taskJobMoneyTransfer || signals.cryptoDeposit)
    return "If this follows the task-scam script, expect small early \u201Cpayouts\u201D and a growing in-app balance — then a demand to deposit your own money (usually crypto) to \u201Cunlock\u201D withdrawals. That deposit is the theft.";
  if (signals.paymentOrEquipmentRequest)
    return isJob
      ? "Expect an invoice or payment link for equipment, training, or onboarding, with a promise of reimbursement after you pay. The reimbursement never comes — payment requests are the point of the approach."
      : "Expect a payment link or bank details with a reason it has to be paid now, and a promise that it's refundable or unlocks something bigger. It won't — the fee is the point of the approach.";
  if (signals.urgentMoneyRequest) return P.family_impersonation.predict;
  if (signals.credentialOrSoftwareRequest)
    return isJob
      ? "Expect follow-up pressure to install the software or open the file quickly, often framed as an \u201Cassessment\u201D. Doing so typically hands over account access or installs malware."
      : "Expect follow-up pressure to install the software, open the file, or share the code quickly. Doing so typically hands over account access or installs malware.";
  if (has("override_lookalike") || has("override_brand_lookalike") || has("brand_name_in_domain") || has("strong_domain_mismatch") || has("link_"))
    return isJob
      ? "Expect the fake site to present a convincing application or login form that captures your personal details, ID documents, or account credentials."
      : "Expect the site to show a convincing login or payment page that captures your card details, passwords, or personal information.";
  if (signals.platformSwitchPressure || has("left_platform") || has("chat_app_link"))
    return isJob
      ? "Once the chat moves to WhatsApp or Telegram, expect a fast-moving \u201Chiring process\u201D: a no-interview offer, then a request for personal details, an upfront payment, or a crypto top-up."
      : "Once the chat moves to WhatsApp or Telegram, expect quicker pressure and a request for money, codes, or personal details — away from any platform protections.";
  if (isJob && (signals.offerWithoutInterview || signals.sensitiveInfoRequest))
    return "Expect an urgent push to \u201Ccomplete onboarding\u201D: bank details for payroll, ID documents, or a payment — before any real interview or contract exists.";
  if (signals.sensitiveInfoRequest)
    return "Expect a push for more: ID documents, bank details, or a code sent to your phone — each one makes it easier to take over your accounts or open new ones in your name.";
  return P[scenario].predict;
}

function buildGuidance(
  level: RiskLevel,
  isLinkedIn: boolean,
  scenario: Scenario,
  opts: {
    classifierFailed: boolean;
    coverage: number;
    harmDone?: "none" | "money" | "id" | "both";
    quick?: boolean;
    hasPhone?: boolean;
  }
): { summary: string; do: string[]; dont: string[] } {
  const copy = SCENARIO_COPY[scenario];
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

  const phoneSteps = opts.hasPhone
    ? [
        "Search the number online, in quotes, to see if others have reported it",
        "If it claims to be a bank, company, or official body, call them on a number you find yourself — their website, your card, or a statement",
      ]
    : [];

  switch (level) {
    case "critical_risk":
    case "high_risk":
      return {
        summary: opts.quick
          ? "Don't use this link, address, or number. If it claims to be from an organisation, contact them through details you find yourself."
          : "Stop engaging with this approach. Verify anything that still looks real only through channels you find yourself.",
        do: [
          ...copy.highDo.slice(0, 1),
          reportOnLinkedIn,
          ...copy.highDo.slice(1),
          ...phoneSteps,
        ].filter((x): x is string => Boolean(x)),
        dont: copy.highDont,
      };
    case "some_concerns":
      return {
        summary: opts.quick
          ? "Something here needs care — don't open, reply, or pay until you've checked it independently."
          : "Treat this carefully — verify independently before you share anything or click links.",
        do: [
          ...copy.someDo,
          ...phoneSteps,
          reportOnLinkedIn && "If it still feels wrong, report the LinkedIn message (More → Report)",
        ].filter((x): x is string => Boolean(x)),
        dont: copy.someDont,
      };
    case "low_apparent_risk":
      return {
        summary: `Looks clearer based on what you provided — that still isn't proof ${copy.subject}.`,
        do: [
          ...copy.lowDo,
          scenario === "job" ? null : "Use contact details you find yourself, not only what was in the message",
        ].filter((x): x is string => Boolean(x)),
        dont: [
          scenario === "job"
            ? "Don't treat this result as confirmation the opportunity is genuine"
            : "Don't treat this result as confirmation it's genuine",
          "Don't skip checks because nothing looked suspicious",
          "Don't share sensitive personal info until you've verified independently",
        ],
      };
    default:
      if (opts.quick) {
        return {
          summary: opts.hasPhone
            ? "We can't verify who a phone number belongs to, so this check can't clear it. That doesn't mean it's a scam — check it yourself before you call back or reply."
            : "The lookups didn't find a problem, but a link or address on its own can't be cleared — what matters is what the message around it asks you to do.",
          do: [
            ...phoneSteps,
            "Paste the whole message it came in for a full check",
            opts.hasPhone ? null : "Contact whoever it claims to be through a website or number you find yourself",
          ].filter((x): x is string => Boolean(x)),
          dont: [
            "Don't assume no findings means it's safe",
            opts.hasPhone ? "Don't call back a number from an unexpected text or missed call" : "Don't enter passwords, card details, or codes on a page you reached from this link",
          ],
        };
      }
      if (opts.classifierFailed) {
        return {
          summary:
            opts.coverage > 0
              ? "The AI wording check failed this time, so we can't clear or escalate based on the message text. Hit Scan again in a moment — your other details are already filled in."
              : "The AI wording check failed this time. Try scanning again in a moment. Adding an email, link, or website also helps if the wording check is unavailable.",
          do: [
            "Scan again in a moment",
            opts.coverage === 0 ? "Add a sender email, link, or website if you have one" : null,
          ].filter((x): x is string => Boolean(x)),
          dont: [
            "Don't assume the approach is safe just because this scan couldn't finish",
            "Don't click links or send documents while you're waiting",
          ],
        };
      }
      return {
        summary:
          "There wasn't enough here to assess. Paste the full message and add the sender's email or any link they sent for a useful check.",
        do: [
          "Paste the full message (not a short snippet)",
          "Add the sender's email, a link they sent, or the official website",
        ],
        dont: [
          "Don't assume no result means low risk",
          "Don't reply or click links until you've got a clearer scan",
        ],
      };
  }
}
