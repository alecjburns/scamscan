import { assess } from "../lib/analyze";
import { parseSignals, sanitizeSignals } from "../lib/prompt";
import { decodeShareToken, encodeShareToken } from "../lib/share";
import { globalLimited, ipLimited } from "../lib/usage";

// Stub ALL network so tests are deterministic and offline:
// - RDAP: domains containing "fresh" are 10 days old; everything else 900 days.
// - hop.example simulates a redirect to a different site.
// - Everything else (link HEADs, Safe Browsing) returns a plain 200.
globalThis.fetch = (async (url: RequestInfo | URL) => {
  const u = String(url);
  if (u.startsWith("https://rdap.org/domain/")) {
    const domain = u.split("/").pop() ?? "";
    const daysAgo = domain.includes("fresh") ? 10 : 900;
    return new Response(
      JSON.stringify({
        events: [{ eventAction: "registration", eventDate: new Date(Date.now() - daysAgo * 86_400_000).toISOString() }],
      }),
      { status: 200 }
    );
  }
  if (u.startsWith("https://hop.example/"))
    return new Response(null, {
      status: 302,
      headers: { location: "https://evil-landing.example/apply" },
    });
  return new Response(null, { status: 200 });
}) as typeof fetch;

let failures = 0;
function check(name: string, cond: boolean, detail?: string) {
  if (cond) console.log(`PASS  ${name}`);
  else {
    failures++;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const BENIGN =
  "We saw your profile and think you would be a great fit for our open data analyst role at our firm.";

async function main() {
  // 1. Message-only submission returns a verdict; no errors on missing optional fields
  const r1 = await assess({ message: BENIGN }, {});
  check("message-only submission returns a verdict", Boolean(r1.risk_level && r1.confidence));

  // 2. Up-front equipment-payment -> high/critical regardless of positive signals
  const r2 = await assess(
    {
      message: "Please pay $300 for your laptop and we will reimburse you after onboarding.",
      claimedCompany: "Acme",
      linkedin: { verification: "verified", hasPosts: "yes", postEngagement: "many" },
    },
    { paymentOrEquipmentRequest: true }
  );
  check(
    "equipment-payment -> high/critical despite positives",
    r2.risk_level === "high_risk" || r2.risk_level === "critical_risk",
    `got ${r2.risk_level}`
  );

  // 3. Verified LinkedIn + crypto-deposit -> still critical
  const r3 = await assess(
    {
      message: "Deposit 0.1 BTC to activate your work account.",
      linkedin: { verification: "verified", hasPosts: "yes", postEngagement: "many" },
    },
    { cryptoDeposit: true }
  );
  check("verified LinkedIn + crypto -> critical", r3.risk_level === "critical_risk", `got ${r3.risk_level}`);

  // 4. Never low_apparent_risk with high confidence
  const probes = [
    await assess({ message: BENIGN }, {}),
    await assess(
      {
        message: BENIGN,
        claimedCompany: "Acme",
        companyWebsite: "acme.com",
        email: "recruiter@acme.com",
        linkedin: { verification: "premium", hasPosts: "yes", postEngagement: "some" },
      },
      {}
    ),
  ];
  check(
    "no low_apparent_risk with confidence high",
    probes.every((p) => !(p.risk_level === "low_apparent_risk" && p.confidence === "high")),
    probes.map((p) => `${p.risk_level}/${p.confidence}`).join(", ")
  );

  // 5. Absence of a LinkedIn verification badge never adds a concerning finding on its own
  const r5 = await assess({ message: BENIGN, linkedin: { verification: "none" } }, {});
  check(
    "no-badge adds no concerning finding",
    r5.findings.concerning.length === 0,
    JSON.stringify(r5.findings.concerning)
  );

  // 6. Thin input -> insufficient_evidence, confidence low
  const r6 = await assess({ message: "Hi, job for you" }, {});
  check(
    "thin input -> insufficient_evidence/low",
    r6.risk_level === "insufficient_evidence" && r6.confidence === "low",
    `got ${r6.risk_level}/${r6.confidence}`
  );

  // 7. Domain mismatch alone counts as one strong signal -> some_concerns
  const r7 = await assess(
    { message: BENIGN, companyWebsite: "acme.com", email: "hr@totally-different-agency.net" },
    {}
  );
  check(
    "domain mismatch alone -> some_concerns",
    r7.risk_level === "some_concerns" &&
      r7.findings.concerning.some((c) => c.id.startsWith("strong_domain_mismatch")),
    `got ${r7.risk_level}`
  );

  // 8. Domain mismatch + one more strong signal -> high_risk
  const r8 = await assess(
    { message: BENIGN, companyWebsite: "acme.com", email: "hr@totally-different-agency.net" },
    { platformSwitchPressure: true }
  );
  check("mismatch + platform switch -> high_risk", r8.risk_level === "high_risk", `got ${r8.risk_level}`);

  // 9. A single freshly registered domain counts once, not twice
  const r9 = await assess({ message: BENIGN, applicationLink: "https://apply.fresh-hire-portal.com/form" }, {});
  const newDomainFindings = r9.findings.concerning.filter((c) => c.id.startsWith("new_domain"));
  check(
    "single new domain counts once -> some_concerns",
    r9.risk_level === "some_concerns" && newDomainFindings.length === 1,
    `got ${r9.risk_level}, ${newDomainFindings.length} new_domain finding(s)`
  );

  // 10. Brand-as-subdomain lookalike -> critical
  const r10 = await assess(
    { message: BENIGN, companyWebsite: "acme.com", email: "recruiter@acme.evil-corp.com" },
    {}
  );
  check(
    "brand-as-subdomain lookalike -> critical",
    r10.risk_level === "critical_risk" &&
      r10.findings.concerning.some((c) => c.id.startsWith("override_lookalike")),
    `got ${r10.risk_level}`
  );

  // 11. Two-part public suffix: scam.co.uk vs acme.co.uk is a mismatch, not a match
  const r11 = await assess(
    { message: BENIGN, companyWebsite: "acme.co.uk", email: "hr@unrelated-agency.co.uk" },
    {}
  );
  check(
    "co.uk domains don't falsely match",
    r11.findings.concerning.some((c) => c.id.startsWith("strong_domain_mismatch")) &&
      !r11.findings.positive.some((p) => p.id === "domain_match"),
    JSON.stringify(r11.findings)
  );

  // 12. Classifier evidence quotes surface in explanations
  const r12 = await assess(
    { message: BENIGN },
    { platformSwitchPressure: true, evidence: { platformSwitchPressure: "add me on WhatsApp now" } }
  );
  check(
    "evidence quote surfaces in finding",
    r12.findings.concerning.some((c) => c.explanation.includes("add me on WhatsApp now")),
    JSON.stringify(r12.findings.concerning)
  );

  // 13. parseSignals handles fences and prose; sanitizeSignals drops junk
  const parsed = sanitizeSignals(
    parseSignals('Here you go:\n```json\n{"cryptoDeposit": true, "bogusKey": true, "evidence": {"cryptoDeposit": "send BTC"}, "couldNotDetermine": [42, "note"]}\n```')
  );
  check(
    "parse + sanitize classifier output",
    parsed.cryptoDeposit === true &&
      !("bogusKey" in parsed) &&
      parsed.evidence?.cryptoDeposit === "send BTC" &&
      parsed.couldNotDetermine?.length === 1,
    JSON.stringify(parsed)
  );

  // 14. Failed/skipped classifier can never produce a low-risk verdict
  const r14 = await assess({ message: BENIGN }, { classifierFailed: true });
  check(
    "classifier failure -> insufficient_evidence with a note",
    r14.risk_level === "insufficient_evidence" &&
      r14.findings.unverified.some((u) => u.id === "classifier_unavailable"),
    `got ${r14.risk_level}`
  );

  // 15. Classifier failure never blocks a deterministic escalation
  const r15 = await assess(
    { message: BENIGN, companyWebsite: "acme.com", email: "recruiter@acme.evil-corp.com" },
    { classifierFailed: true }
  );
  check("classifier failure still allows critical", r15.risk_level === "critical_risk", `got ${r15.risk_level}`);

  // 16. Employer mismatch alone is one strong signal -> some_concerns
  const r16 = await assess(
    {
      message: BENIGN,
      contactSource: "linkedin",
      claimedCompany: "Acme",
      linkedin: { profileEmployer: "OtherCorp Staffing" },
    },
    {}
  );
  check(
    "employer mismatch -> some_concerns",
    r16.risk_level === "some_concerns" &&
      r16.findings.concerning.some((c) => c.id === "li_employer_mismatch"),
    `got ${r16.risk_level}`
  );

  // 17. No posts is a soft concern
  const r17 = await assess(
    {
      message: BENIGN,
      contactSource: "linkedin",
      linkedin: { hasPosts: "no" },
    },
    {}
  );
  check(
    "no posts -> soft finding",
    r17.findings.concerning.some((c) => c.id === "li_no_posts"),
    `got ${r17.risk_level} ${JSON.stringify(r17.findings.concerning.map((c) => c.id))}`
  );

  // 18. Zero engagement (with posts) is soft; with employer mismatch → high_risk
  const r18a = await assess(
    {
      message: BENIGN,
      contactSource: "linkedin",
      linkedin: { hasPosts: "yes", postEngagement: "none" },
    },
    {}
  );
  check(
    "zero engagement -> soft finding",
    r18a.findings.concerning.some((c) => c.id === "li_no_engagement"),
    JSON.stringify(r18a.findings.concerning.map((c) => c.id))
  );

  const r18 = await assess(
    {
      message: BENIGN,
      contactSource: "linkedin",
      claimedCompany: "Acme",
      linkedin: {
        profileEmployer: "OtherCorp Staffing",
        hasPosts: "yes",
        postEngagement: "none",
        mutualConnections: "no",
      },
    },
    {}
  );
  // one strong (employer) + soft engagement → some_concerns (strongCount 1)
  check(
    "employer mismatch + zero engagement -> some_concerns",
    r18.risk_level === "some_concerns" &&
      r18.findings.concerning.some((c) => c.id === "li_employer_mismatch") &&
      r18.findings.concerning.some((c) => c.id === "li_no_engagement"),
    `got ${r18.risk_level}`
  );

  // 19. "Not sure" answers contribute nothing
  const r19 = await assess(
    {
      message: BENIGN,
      contactSource: "linkedin",
      linkedin: {
        verification: "unknown",
        hasPosts: "unknown",
        postEngagement: "unknown",
        mutualConnections: "unknown",
      },
    },
    {}
  );
  check(
    "all not-sure answers add no concerning findings",
    r19.findings.concerning.length === 0,
    JSON.stringify(r19.findings.concerning)
  );

  // 20. contactSource=linkedin alone marks the report as LinkedIn
  const r20 = await assess({ message: BENIGN, contactSource: "linkedin" }, {});
  check("contactSource linkedin -> is_linkedin", r20.is_linkedin === true);

  // 21. Full positive profile never cancels a crypto override
  const r21 = await assess(
    {
      message: "Deposit 0.1 BTC to activate your work account.",
      contactSource: "linkedin",
      linkedin: {
        verification: "verified",
        hasPosts: "yes",
        postEngagement: "many",
        mutualConnections: "yes",
      },
    },
    { cryptoDeposit: true }
  );
  check("fully positive profile + crypto -> still critical", r21.risk_level === "critical_risk", `got ${r21.risk_level}`);

  // 22. Per-IP limiter: 3/minute allowed, 4th rejected, window ages out
  const t0 = Date.now();
  const ipResults = Array.from({ length: 4 }, () => ipLimited("test-ip", t0));
  check(
    "per-IP limit allows 3/min then rejects",
    ipResults.slice(0, 3).every((r) => !r) && ipResults[3] === true,
    JSON.stringify(ipResults)
  );
  check("per-IP window ages out after a minute", ipLimited("test-ip", t0 + 61_000) === false);

  // 23. Global limiter: 5/minute allowed, 6th rejected
  const globalResults = Array.from({ length: 6 }, () => globalLimited(t0));
  check(
    "global limit allows 5/min then rejects",
    globalResults.slice(0, 5).every((r) => !r) && globalResults[5] === true,
    JSON.stringify(globalResults)
  );

  // 24. Known staffing agency domain vs company site is soft, not strong mismatch
  const r24 = await assess(
    {
      message: BENIGN,
      companyWebsite: "acme.com",
      email: "anna@michaelpage.com",
    },
    {}
  );
  check(
    "agency domain is soft, not strong mismatch",
    r24.findings.concerning.some((c) => c.id.startsWith("agency_contact")) &&
      !r24.findings.concerning.some((c) => c.id.startsWith("strong_domain_mismatch")) &&
      r24.risk_level !== "high_risk" &&
      r24.risk_level !== "critical_risk",
    `got ${r24.risk_level} ${JSON.stringify(r24.findings.concerning)}`
  );

  // 25. Email + application link domains that disagree add a soft signal
  const r25 = await assess(
    {
      message: BENIGN,
      email: "recruiter@one-firm.com",
      applicationLink: "https://apply.other-portal.net/job/1",
      companyWebsite: "acme.com",
    },
    {}
  );
  check(
    "disagreeing contact domains surface",
    r25.findings.concerning.some((c) => c.id === "contact_domains_disagree") ||
      r25.findings.concerning.filter((c) => c.id.startsWith("strong_domain_mismatch")).length >= 2,
    JSON.stringify(r25.findings.concerning.map((c) => c.id))
  );

  // 26. Report always includes checks_run
  const r26 = await assess({ message: BENIGN }, {});
  check("checks_run present", Array.isArray(r26.checks_run) && r26.checks_run.length > 0);

  // 27. LinkedIn contact source alone does not claim profile answers were reported
  const r27 = await assess({ message: BENIGN, contactSource: "linkedin" }, { classifierFailed: true });
  check(
    "linkedin source without answers is labelled honestly",
    r27.checks_run.some((c) => c.includes("no profile answers")) &&
      !r27.checks_run.some((c) => c === "LinkedIn profile answers you reported"),
    JSON.stringify(r27.checks_run)
  );

  // 28. Classifier failure with coverage tells the user to retry, not to add more fields
  const r28 = await assess(
    {
      message: BENIGN,
      contactSource: "linkedin",
      claimedCompany: "Acme",
      linkedin: { verification: "verified", mutualConnections: "yes" },
    },
    { classifierFailed: true }
  );
  check(
    "classifier fail + coverage nudges retry",
    r28.risk_level === "insufficient_evidence" &&
      /scan again/i.test(r28.recommended_action) &&
      r28.classifier_failed === true &&
      r28.guidance.do.length > 0 &&
      r28.guidance.dont.length > 0,
    r28.recommended_action
  );

  // 29. High-risk guidance always includes hard don'ts
  const r29 = await assess(
    { message: BENIGN },
    { cryptoDeposit: true }
  );
  check(
    "critical guidance has do/dont lists",
    r29.risk_level === "critical_risk" &&
      r29.guidance.dont.some((d) => /money|crypto|password/i.test(d)) &&
      r29.guidance.do.length >= 1,
    JSON.stringify(r29.guidance)
  );

  // 30. Links/emails in the pasted message are used without separate fields
  const { applyExtractedContacts } = await import("../lib/extract");
  const extracted = applyExtractedContacts({
    message: "Apply here https://apply.fresh-hire-portal.com/x and email hr@evil.example",
    email: undefined,
    applicationLink: undefined,
  });
  check(
    "extract fills email and link from message",
    extracted.email === "hr@evil.example" &&
      (extracted.applicationLink ?? "").includes("fresh-hire-portal.com"),
    JSON.stringify(extracted)
  );
  const r30 = await assess(extracted, {});
  check(
    "extracted fresh domain still scores",
    r30.findings.concerning.some((c) => c.id.startsWith("new_domain")),
    JSON.stringify(r30.findings.concerning.map((c) => c.id))
  );

  // 31. Off-platform move reported by user is a strong signal
  const r31 = await assess(
    { message: BENIGN, contactSource: "whatsapp", leftPlatform: "yes" },
    {}
  );
  check(
    "left platform -> some_concerns",
    r31.risk_level === "some_concerns" &&
      r31.findings.concerning.some((c) => c.id === "left_platform"),
    `got ${r31.risk_level}`
  );

  // 32. Harm already done switches guidance to report/freeze steps
  const r32 = await assess(
    { message: BENIGN, harmDone: "money" },
    { cryptoDeposit: true }
  );
  check(
    "harmDone money overrides guidance",
    /bank|IC3|ReportFraud/i.test(r32.guidance.do.join(" ")) &&
      r32.guidance.dont.some((d) => /more money/i.test(d)),
    JSON.stringify(r32.guidance)
  );

  // 33. Senior claim + no posts is a soft LinkedIn signal
  const r33 = await assess(
    {
      message: BENIGN,
      contactSource: "linkedin",
      linkedin: { hasPosts: "no" },
    },
    { claimsSeniorRole: true }
  );
  check(
    "senior + no posts soft finding",
    r33.findings.concerning.some((c) => c.id === "li_senior_silent"),
    JSON.stringify(r33.findings.concerning.map((c) => c.id))
  );

  // 34. URL shortener in the application link is a soft signal
  const r34 = await assess(
    { message: BENIGN, applicationLink: "https://bit.ly/apply-now" },
    {}
  );
  check(
    "shortener link -> soft finding",
    r34.findings.concerning.some((c) => c.id === "link_shortener"),
    JSON.stringify(r34.findings.concerning.map((c) => c.id))
  );

  // 35. Punycode domain is a strong signal
  const r35 = await assess(
    { message: BENIGN, applicationLink: "https://xn--pple-43d.example/careers" },
    {}
  );
  check(
    "punycode link -> strong -> some_concerns",
    r35.risk_level === "some_concerns" &&
      r35.findings.concerning.some((c) => c.id === "link_punycode"),
    `got ${r35.risk_level}`
  );

  // 36. Link that silently redirects to a different site is a strong signal
  const r36 = await assess(
    { message: BENIGN, applicationLink: "https://hop.example/j/123" },
    {}
  );
  check(
    "hidden redirect -> strong finding",
    r36.findings.concerning.some((c) => c.id === "link_redirects_elsewhere"),
    JSON.stringify(r36.findings.concerning.map((c) => c.id))
  );

  // 37. Share tokens round-trip; tampering breaks them
  const token = encodeShareToken(r36);
  const decoded = decodeShareToken(token);
  const tampered = decodeShareToken(`${token.slice(0, -4)}AAAA`);
  check(
    "share token roundtrip + tamper rejection",
    decoded?.report.risk_level === r36.risk_level && tampered === null,
    `decoded=${decoded?.report.risk_level} tampered=${String(tampered)}`
  );

  // 38. Task-scam verdicts predict the deposit ask; clean scans predict nothing
  const r38 = await assess({ message: BENIGN }, { taskJobMoneyTransfer: true });
  const r38b = await assess({ message: BENIGN }, {});
  check(
    "predicted next move on task scam only",
    Boolean(r38.predicted_next && /deposit/i.test(r38.predicted_next)) &&
      r38b.predicted_next === undefined,
    r38.predicted_next ?? "none"
  );

  // 39. Screenshot-only scan isn't dismissed as insufficient for thin text
  const r39 = await assess({ message: "", hasImage: true }, { genericMassMessage: true });
  check(
    "image-only scan gets a real verdict",
    r39.risk_level !== "insufficient_evidence",
    `got ${r39.risk_level}`
  );

  // 40. Screenshot-extracted contacts survive sanitization; junk doesn't
  const s40 = sanitizeSignals({
    extractedEmails: ["Anna@Novatech-Jobs.com", "not-an-email"],
    extractedLinks: ["https://bit.ly/x", "javascript:alert(1)"],
  });
  check(
    "screenshot contacts sanitized",
    s40.extractedEmails?.length === 1 &&
      s40.extractedEmails[0] === "anna@novatech-jobs.com" &&
      s40.extractedLinks?.length === 1,
    JSON.stringify(s40)
  );

  // 41. Dangerous verdicts advise silence, with an exit script attached
  const r41 = await assess({ message: BENIGN }, { cryptoDeposit: true });
  check(
    "high/critical -> dont_reply exit script",
    r41.suggested_reply?.mode === "dont_reply" &&
      /won't be continuing/i.test(r41.suggested_reply.text),
    JSON.stringify(r41.suggested_reply)
  );

  // 42. some_concerns -> verification-request reply naming the official domain
  const r42 = await assess(
    { message: BENIGN, companyWebsite: "https://acme.com", leftPlatform: "yes" },
    {}
  );
  check(
    "some_concerns -> verify reply with official domain",
    r42.risk_level === "some_concerns" &&
      r42.suggested_reply?.mode === "verify" &&
      r42.suggested_reply.text.includes("@acme.com") &&
      /video call/i.test(r42.suggested_reply.text),
    JSON.stringify(r42.suggested_reply)
  );

  // 43. Low risk -> gentle verify reply; insufficient evidence -> no reply
  const r43 = await assess(
    { message: `${BENIGN} We'd like to schedule a first interview next week.` },
    {}
  );
  const r43b = await assess({ message: "hi" }, {});
  check(
    "low risk verify reply / insufficient has none",
    r43.suggested_reply?.mode === "verify" && r43b.suggested_reply === undefined,
    `low=${r43.suggested_reply?.mode} insufficient=${String(r43b.suggested_reply)}`
  );

  // 44. Harm already done -> exit script even without a scary verdict
  const r44 = await assess({ message: BENIGN, harmDone: "money" }, {});
  check(
    "harm done -> dont_reply regardless of level",
    r44.suggested_reply?.mode === "dont_reply",
    JSON.stringify(r44.suggested_reply)
  );

  // 45. Thin scans list the specific missing inputs; provided ones drop out
  const r45 = await assess({ message: "hi" }, {});
  const r45b = await assess(
    { message: "hi", email: "anna@acme.com", contactSource: "linkedin" },
    {}
  );
  check(
    "missing_info lists gaps and respects provided fields",
    Boolean(
      r45.missing_info?.some((m) => /email/i.test(m)) &&
        r45b.missing_info &&
        !r45b.missing_info.some((m) => /sender's email/i.test(m)) &&
        r45b.missing_info.some((m) => /linkedin/i.test(m))
    ),
    JSON.stringify({ a: r45.missing_info, b: r45b.missing_info })
  );

  // 46. Confident dangerous verdicts don't nag for more info
  const r46 = await assess(
    { message: BENIGN, email: "x@a.com", companyWebsite: "https://b.com" },
    { cryptoDeposit: true, platformSwitchPressure: true }
  );
  check(
    "confident verdicts skip missing_info",
    r46.missing_info === undefined,
    JSON.stringify(r46.missing_info)
  );

  // 47. Every link in a message is checked, not just the first
  const r47 = await assess(
    applyExtractedContacts({
      message: "Info: https://www.acme.com/about — apply at https://hop.example/j/9 or https://xn--pple-43d.example/x",
    }),
    {}
  );
  check(
    "later links in a message still get forensics",
    r47.findings.concerning.some((c) => c.id === "link_redirects_elsewhere") &&
      r47.findings.concerning.some((c) => c.id === "link_punycode"),
    JSON.stringify(r47.findings.concerning.map((c) => c.id))
  );

  // 48. Several bad links collapse to one finding per type (no strong inflation)
  const r48 = await assess(
    { message: BENIGN, applicationLink: "https://bit.ly/a", extraLinks: ["https://tinyurl.com/b"] },
    {}
  );
  check(
    "multiple shorteners -> one soft finding",
    r48.findings.concerning.filter((c) => c.id === "link_shortener").length === 1,
    JSON.stringify(r48.findings.concerning.map((c) => c.id))
  );

  // 49. Lookalike hidden in a later contact is still critical
  const r49 = await assess(
    {
      message: BENIGN,
      companyWebsite: "acme.com",
      email: "jo@acme.com",
      extraLinks: ["https://acme-onboarding.com/start"],
    },
    {}
  );
  check(
    "lookalike in an extra link -> critical",
    r49.risk_level === "critical_risk",
    `got ${r49.risk_level}`
  );

  // 50. Incidental links (calendly etc.) don't count against the sender
  const r50 = await assess(
    {
      message: BENIGN,
      companyWebsite: "acme.com",
      email: "jo@acme.com",
      extraLinks: ["https://calendly.com/jo/30min", "https://www.linkedin.com/in/jo"],
    },
    {}
  );
  check(
    "neutral platform links add no concerns",
    r50.findings.concerning.length === 0 && r50.risk_level === "low_apparent_risk",
    JSON.stringify(r50.findings.concerning.map((c) => c.id))
  );

  // 51. Gmail sender claiming a company (no official site) -> webmail finding
  const r51 = await assess({ message: BENIGN, email: "acme.hr.team@gmail.com", claimedCompany: "Acme Corp" }, {});
  check(
    "webmail sender with company claim -> soft finding",
    r51.findings.concerning.some((c) => c.id === "webmail_sender"),
    JSON.stringify(r51.findings.concerning.map((c) => c.id))
  );
  const r51b = await assess(
    { message: BENIGN, email: "acme.hr.team@gmail.com" },
    { companyNamed: "Acme" }
  );
  check(
    "company named in message also triggers webmail check",
    r51b.findings.concerning.some((c) => c.id === "webmail_sender"),
    JSON.stringify(r51b.findings.concerning.map((c) => c.id))
  );
  const r51c = await assess({ message: BENIGN, email: "acme@gmail.com", companyWebsite: "acme.com" }, {});
  check(
    "webmail vs official site explains it's personal email",
    r51c.findings.concerning.some((c) => c.id.startsWith("strong_domain_mismatch") && /free personal email/.test(c.explanation)),
    JSON.stringify(r51c.findings.concerning)
  );

  // 52. Company name vs contact domain, without an official site
  const r52 = await assess(
    { message: BENIGN, email: "hr@deloitte-careers-hr.com", claimedCompany: "Deloitte" },
    {}
  );
  check(
    "domain containing company name -> strong lookalike",
    r52.risk_level === "some_concerns" &&
      r52.findings.concerning.some((c) => c.id === "company_name_lookalike"),
    `${r52.risk_level} ${JSON.stringify(r52.findings.concerning.map((c) => c.id))}`
  );
  const r52b = await assess(
    { message: BENIGN, email: "jo@amazon.com", claimedCompany: "Amazon Web Services" },
    {}
  );
  check(
    "plain company domain matches multi-word name",
    !r52b.findings.concerning.some((c) => /company_name/.test(c.id)),
    JSON.stringify(r52b.findings.concerning.map((c) => c.id))
  );
  const r52c = await assess(
    { message: BENIGN, email: "jo@talentbridge-global.com", claimedCompany: "Acme Corp" },
    {}
  );
  check(
    "agency-like domain is not flagged as unrelated to the company",
    !r52c.findings.concerning.some((c) => c.id === "company_name_unrelated"),
    JSON.stringify(r52c.findings.concerning.map((c) => c.id))
  );
  const r52d = await assess(
    { message: BENIGN, email: "jo@northwindmail.com", claimedCompany: "Acme Corp" },
    {}
  );
  check(
    "unrelated non-agency domain -> company_name_unrelated",
    r52d.findings.concerning.some((c) => c.id === "company_name_unrelated"),
    JSON.stringify(r52d.findings.concerning.map((c) => c.id))
  );

  // 53. New scam types are hard overrides
  for (const [key, id] of [
    ["fakeCheckOrOverpayment", "override_fake_check"],
    ["reshippingOrPackageHandling", "override_reshipping"],
    ["moneyMuleProcessing", "override_mule"],
  ] as const) {
    const r = await assess({ message: BENIGN }, { [key]: true });
    check(
      `${key} -> high_risk with prediction`,
      r.risk_level === "high_risk" && r.findings.concerning.some((c) => c.id === id) && Boolean(r.predicted_next),
      `got ${r.risk_level}`
    );
  }

  // 54. Chat-app link is a strong signal
  const r54 = await assess(applyExtractedContacts({ message: `${BENIGN} Message me here: https://wa.me/15551234567` }), {});
  check(
    "wa.me link -> chat_app_link strong",
    r54.risk_level === "some_concerns" && r54.findings.concerning.some((c) => c.id === "chat_app_link"),
    `${r54.risk_level} ${JSON.stringify(r54.findings.concerning.map((c) => c.id))}`
  );

  // 54b. A chat link isn't the "application link" and isn't a hidden redirect
  const e54 = applyExtractedContacts({
    message: "Chat https://wa.me/15551234567 or apply https://jobs.acme.com/1",
    applicationLink: undefined as string | undefined,
  });
  const r54b = await assess({ ...e54, email: "x@gmail.com" }, {});
  check(
    "chat link not primary, not a redirect, no domain-disagree noise",
    (e54.applicationLink ?? "").includes("acme.com") &&
      !r54b.findings.concerning.some((c) => c.id === "link_redirects_elsewhere"),
    JSON.stringify({ link: e54.applicationLink, ids: r54b.findings.concerning.map((c) => c.id) })
  );

  // 55. Classifier companyNamed is sanitised
  const s55 = sanitizeSignals({ companyNamed: "Acme <script>alert(1)</script> Ltd" });
  check("companyNamed stripped of markup", !/[<>()]/.test(s55.companyNamed ?? "<"), s55.companyNamed);


  // ── Scenarios beyond job scams ────────────────────────────────────────
  // 56. Classifier scenario is sanitised to the enum; new signals pass through
  const s56 = sanitizeSignals({ scenario: "rental", upfrontDepositBeforeViewing: true, landlordCannotShow: "yes" });
  const s56b = sanitizeSignals({ scenario: "pyramid" });
  const s56c = sanitizeSignals({ cryptoDeposit: true });
  check(
    "scenario sanitised to enum, default other",
    s56.scenario === "rental" && s56.upfrontDepositBeforeViewing === true && !s56.landlordCannotShow &&
      s56b.scenario === "other" && s56c.scenario === "other",
    JSON.stringify({ s56, s56b, s56c })
  );

  const JOB_WORDS = /recruit|interview|\broles?\b|hiring|onboarding|careers|\bjobs?\b|employer|candidate/i;
  const noJobWording = (name: string, r: Awaited<ReturnType<typeof assess>>) => {
    const text = JSON.stringify(r);
    const hit = text.match(JOB_WORDS);
    check(`${name}: no job wording in a ${r.scenario} result`, !hit, hit ? `found "${hit[0]}" in ${text.slice(Math.max(0, (hit.index ?? 0) - 80), (hit.index ?? 0) + 40)}` : undefined);
  };

  // 57. Rental: deposit before viewing + landlord can't show -> high_risk
  const RENTAL_SCAM = "The flat is yours if you send the £500 holding deposit today. I'm working abroad so can't show it, I'll post the keys.";
  const r57 = await assess(
    { message: RENTAL_SCAM, email: "landlord.john@gmail.com", companyWebsite: "https://bestlets.co.uk" },
    { scenario: "rental", upfrontDepositBeforeViewing: true, landlordCannotShow: true, bankTransferPressure: true }
  );
  check(
    "rental deposit + absent landlord -> high_risk, scenario rental",
    r57.risk_level === "high_risk" && r57.scenario === "rental" &&
      r57.findings.concerning.some((c) => c.id === "rental_deposit_before_viewing") &&
      r57.findings.concerning.some((c) => c.id === "rental_cannot_view") &&
      Boolean(r57.predicted_next && /deposit/i.test(r57.predicted_next)),
    `${r57.risk_level} ${r57.scenario} ${JSON.stringify(r57.findings.concerning.map((c) => c.id))}`
  );
  noJobWording("rental high", r57);

  // 58. Benign rental and marketplace messages stay low
  const r58 = await assess(
    { message: "Hi, the two-bed flat is still available. Viewings are Saturday 10-12; the deposit goes into a protection scheme once you sign the tenancy agreement." },
    { scenario: "rental" }
  );
  const r58b = await assess(
    { message: "Hi, is the bike still for sale? I can collect tomorrow evening and pay cash or through the app checkout, whichever you prefer." },
    { scenario: "marketplace" }
  );
  const r58c = await assess(
    { message: "Deposit is five weeks' rent, paid by bank transfer to the agency after the viewing and referencing." },
    { scenario: "rental", bankTransferPressure: true }
  );
  check(
    "benign rental / marketplace are not high",
    r58.risk_level === "low_apparent_risk" && r58b.risk_level === "low_apparent_risk" &&
      r58c.risk_level !== "high_risk" && r58c.risk_level !== "critical_risk",
    `${r58.risk_level} ${r58b.risk_level} ${r58c.risk_level}`
  );
  check(
    "low rental result never sounds confident",
    /isn't proof/i.test(r58.recommended_action) && r58.suggested_reply?.mode === "verify" && /viewing/i.test(r58.suggested_reply.text),
    `${r58.recommended_action} ${JSON.stringify(r58.suggested_reply)}`
  );
  noJobWording("rental low", r58);
  noJobWording("marketplace low", r58b);

  // 59. Marketplace: code-to-receive-payment is critical; fake confirmation high; courier + off-platform high
  const r59 = await assess(
    { message: "I've paid, just enter your card details on the link to receive the money", contactSource: "marketplace" },
    { scenario: "marketplace", cardOrCodeToReceivePayment: true }
  );
  const r59b = await assess(
    { message: "Payment sent, check the confirmation email from the marketplace to release funds" },
    { scenario: "marketplace", fakePaymentConfirmation: true }
  );
  const r59c = await assess(
    { message: "My courier will collect, pay the insurance fee and we continue on WhatsApp outside the app" },
    { scenario: "marketplace", courierChosenByBuyer: true, offPlatformPayment: true }
  );
  check(
    "marketplace tiers: code critical, fake confirmation high, courier+off-platform high",
    r59.risk_level === "critical_risk" && r59.findings.concerning.some((c) => c.id === "override_code_to_receive") &&
      r59b.risk_level === "high_risk" && r59b.findings.concerning.some((c) => c.id === "override_fake_payment") &&
      r59c.risk_level === "high_risk",
    `${r59.risk_level} ${r59b.risk_level} ${r59c.risk_level}`
  );
  noJobWording("marketplace critical", r59);

  // 60. Delivery/toll: fee via link + fine threat -> high; brand lookalike link -> critical; no reply suggested
  const DELIVERY = "Royal Mail: your parcel is held. Pay the £1.45 redelivery fee within 24h or it will be returned and a fine applied: https://r0yalmail-parcel.com/pay";
  const { applyExtractedContacts: extract60 } = await import("../lib/extract");
  const r60 = await assess(extract60({ message: DELIVERY, contactSource: "sms" }), {
    scenario: "delivery_toll", smallFeeViaLink: true, fineOrPenaltyThreat: true, urgencyOrSecrecy: true,
  });
  const r60b = await assess(
    { message: "Unpaid toll of $3.95. Pay now to avoid a penalty." },
    { scenario: "delivery_toll", smallFeeViaLink: true, fineOrPenaltyThreat: true }
  );
  check(
    "delivery fee link + typo brand domain -> critical",
    r60.risk_level === "critical_risk" && r60.scenario === "delivery_toll" &&
      r60.findings.concerning.some((c) => c.id.startsWith("override_brand_lookalike")),
    `${r60.risk_level} ${JSON.stringify(r60.findings.concerning.map((c) => c.id))}`
  );
  check(
    "toll fee + penalty -> high_risk, no copy-paste reply",
    r60b.risk_level === "high_risk" && r60b.suggested_reply === undefined &&
      r60b.guidance.dont.some((d) => /STOP/.test(d)),
    `${r60b.risk_level} ${JSON.stringify(r60b.suggested_reply)}`
  );
  noJobWording("delivery", r60);

  // 61. Family impersonation: new number + money -> high override; new number alone -> some_concerns
  const r61 = await assess(
    { message: "Hi Mum, this is my new number, phone broke. Can you pay a bill for me today? Can't talk right now." },
    { scenario: "family_impersonation", relativeNewNumber: true, urgentMoneyRequest: true, cannotCallOrVerify: true }
  );
  const r61b = await assess(
    { message: "Hi Dad it's me, new number, save this one" },
    { scenario: "family_impersonation", relativeNewNumber: true }
  );
  check(
    "family new number + money -> high; alone -> some_concerns",
    r61.risk_level === "high_risk" && r61.findings.concerning.some((c) => c.id === "override_family_new_number") &&
      !r61.findings.concerning.some((c) => c.id === "family_new_number") &&
      r61b.risk_level === "some_concerns" && r61b.suggested_reply?.mode === "verify" &&
      /voice|call/i.test(r61b.suggested_reply.text),
    `${r61.risk_level} ${r61b.risk_level} ${JSON.stringify(r61b.suggested_reply)}`
  );
  noJobWording("family", r61);
  noJobWording("family some", r61b);

  // 62. Romance/investment: withdrawal fee critical; platform steering + guaranteed returns high
  const r62 = await assess(
    { message: "To withdraw your $40,000 profit you must first pay the 15% tax." },
    { scenario: "romance_investment", withdrawalFeeToRelease: true }
  );
  const r62b = await assess(
    { message: "My uncle taught me this trading platform, guaranteed 30% a week, let me help you sign up" },
    { scenario: "romance_investment", investmentPlatformSteering: true, guaranteedReturns: true }
  );
  check(
    "investment: withdrawal fee critical; steering + guaranteed high",
    r62.risk_level === "critical_risk" && r62.findings.concerning.some((c) => c.id === "override_withdrawal_fee") &&
      r62b.risk_level === "high_risk" && Boolean(r62b.predicted_next && /withdraw/i.test(r62b.predicted_next)),
    `${r62.risk_level} ${r62b.risk_level}`
  );
  noJobWording("romance", r62b);

  // 63. Business payment: changed bank details + urgency -> high override; alone -> some_concerns; gift cards -> high
  const r63 = await assess(
    { message: "Please note our bank details have changed. Pay invoice 4471 to the new account today, keep this confidential.", email: "accounts@supplier-billing.com" },
    { scenario: "business_payment", changedBankDetails: true, urgencyOrSecrecy: true }
  );
  const r63b = await assess(
    { message: "Our bank details have changed, please update your records for future invoices." },
    { scenario: "business_payment", changedBankDetails: true }
  );
  const r63c = await assess(
    { message: "It's the CEO. I need you to buy 5 Apple gift cards for a client and send me the codes. Keep it between us." },
    { scenario: "business_payment", giftCardPurchase: true, executiveImpersonation: true, urgencyOrSecrecy: true }
  );
  check(
    "business: changed bank + urgency high; alone some_concerns; gift cards high",
    r63.risk_level === "high_risk" && r63.findings.concerning.some((c) => c.id === "override_changed_bank_urgent") &&
      r63b.risk_level === "some_concerns" && r63b.findings.concerning.some((c) => c.id === "changed_bank_details") &&
      r63c.risk_level === "high_risk" && r63c.findings.concerning.some((c) => c.id === "override_gift_cards"),
    `${r63.risk_level} ${r63b.risk_level} ${r63c.risk_level}`
  );
  noJobWording("business", r63);
  noJobWording("business some", r63b);

  // 64. Non-job webmail/domain wording doesn't mention recruiters
  const r64 = await assess(
    { message: "Invoice attached, please pay by Friday.", email: "billing.dept@gmail.com", companyWebsite: "acme.com" },
    { scenario: "business_payment" }
  );
  check(
    "non-job domain mismatch explained without recruiter wording",
    r64.findings.concerning.some((c) => c.id.startsWith("strong_domain_mismatch") && /genuine organisations/.test(c.explanation)),
    JSON.stringify(r64.findings.concerning)
  );
  noJobWording("business mismatch", r64);

  // 65. Scenario is set on every report; job stays job; classifier fallback uses keywords
  const r65 = await assess({ message: "Hi, your flat viewing is confirmed for Saturday, deposit after you sign." }, { classifierFailed: true });
  check(
    "scenario set on every report (job default, keyword fallback)",
    [r1, r2, r6, r14, r42, r57, r60].every((r) => Boolean(r.scenario)) &&
      r1.scenario === "job" && r42.scenario === "job" && r65.scenario === "rental",
    JSON.stringify([r1.scenario, r42.scenario, r65.scenario])
  );
  check(
    "job wording still used for job results",
    /recruitment/i.test(r1.checks_run[0]) && /role/i.test(r43.recommended_action) &&
      JOB_WORDS.test(JSON.stringify(r2)), // the wording check above can actually fire
    `${r1.checks_run[0]} | ${r43.recommended_action}`
  );
  const r65b = await assess({ message: "Pay the fee to release your parcel" }, { scenario: "other", paymentOrEquipmentRequest: true });
  noJobWording("other payment", r65b);

  // ── Quick checks ──────────────────────────────────────────────────────
  const { detectQuickCheck } = await import("../lib/quick");
  const { mergeContacts } = await import("../lib/extract");
  // Mirrors the route: extract, detect, merge, then assess with no classifier.
  const quickScan = async (message: string) => {
    const q = detectQuickCheck(message);
    if (!q) return null;
    let input = applyExtractedContacts({ message } as Parameters<typeof assess>[0]);
    input = mergeContacts(input, q.emails, q.links);
    if (q.phones.length) input.phones = q.phones;
    return assess(input, { quickCheck: true });
  };

  // 66. Detection: link/email/phone only (with labels) yes; sentences no
  check(
    "quick-check detection",
    Boolean(detectQuickCheck("https://bit.ly/abc")) &&
      Boolean(detectQuickCheck("Link: www.example-shop.com/deal")) &&
      Boolean(detectQuickCheck("paypa1-secure.com")) &&
      Boolean(detectQuickCheck("support@fresh-paypal-help.com")) &&
      Boolean(detectQuickCheck("+44 7700 900123")) &&
      Boolean(detectQuickCheck("from: (555) 123-4567, https://hop.example/x")) &&
      !detectQuickCheck("Hi, your parcel is waiting, pay the fee here https://x.example/pay") &&
      !detectQuickCheck("Hi Mum this is my new number 07700 900123") &&
      !detectQuickCheck("call 123") &&
      !detectQuickCheck(""),
    "detection mismatch"
  );

  // 67. Link-only: brand typo domain -> critical, quick_check set, accurate checks_run
  const q67 = await quickScan("paypa1-secure.com");
  check(
    "link-only quick check: typo brand -> critical",
    q67?.quick_check === true && q67.risk_level === "critical_risk" && q67.scenario === "other" &&
      q67.findings.concerning.some((c) => c.id.startsWith("override_brand_lookalike")) &&
      q67.checks_run.some((c) => /registration age/.test(c)) &&
      q67.checks_run.some((c) => /well-known brands/.test(c)) &&
      !q67.checks_run.some((c) => /wording patterns/.test(c)) && !q67.classifier_failed,
    `${q67?.risk_level} ${JSON.stringify(q67?.checks_run)}`
  );
  const q67b = await quickScan("https://www.example-shop.com/deal");
  check(
    "clean link-only quick check -> insufficient_evidence, never low",
    q67b?.risk_level === "insufficient_evidence" && q67b.quick_check === true &&
      q67b.findings.positive.some((p) => p.id.startsWith("established_domain")) &&
      Boolean(q67b.missing_info?.some((m) => /full message/i.test(m))),
    `${q67b?.risk_level} ${JSON.stringify(q67b?.findings)}`
  );
  const q67c = await quickScan("https://bit.ly/abc");
  check(
    "shortener-only quick check surfaces finding but isn't high",
    q67c?.findings.concerning.some((c) => c.id === "link_shortener") === true && q67c.risk_level === "insufficient_evidence",
    `${q67c?.risk_level}`
  );

  // 68. Email-only: new domain + brand name -> high; plain gmail -> insufficient with a note
  const q68 = await quickScan("support@fresh-paypal-help.com");
  const q68b = await quickScan("someone.random@gmail.com");
  check(
    "email-only quick checks",
    q68?.risk_level === "high_risk" && q68.quick_check === true &&
      q68.findings.concerning.some((c) => c.id.startsWith("brand_name_in_domain")) &&
      q68.findings.concerning.some((c) => c.id.startsWith("new_domain")) &&
      q68b?.risk_level === "insufficient_evidence" && q68b.findings.unverified.some((u) => u.id === "webmail_address") &&
      q68b.checks_run.some((c) => /free personal email/.test(c)),
    `${q68?.risk_level} ${q68b?.risk_level} ${JSON.stringify(q68b?.findings)}`
  );

  // 69. Phone-only: honest "can't verify", practical steps, insufficient_evidence
  const q69 = await quickScan("+44 7700 900123");
  check(
    "phone-only quick check is honest and practical",
    q69?.risk_level === "insufficient_evidence" && q69.quick_check === true &&
      q69.findings.unverified.some((u) => u.id === "phone_unverifiable") &&
      q69.guidance.do.some((d) => /search the number/i.test(d)) &&
      q69.guidance.do.some((d) => /number you find yourself/i.test(d)) &&
      q69.checks_run.some((c) => /can't look up/.test(c)) &&
      q69.suggested_reply === undefined,
    JSON.stringify(q69)
  );
  noJobWording("phone quick", q69!);
  noJobWording("link quick", q67!);
  const q69b = await quickScan("070 1234 5678");
  check(
    "personal/premium-rate number flagged softly",
    q69b?.findings.concerning.some((c) => c.id === "phone_premium_or_personal") === true &&
      q69b.risk_level === "insufficient_evidence",
    `${q69b?.risk_level}`
  );

  // 70. Brand check doesn't flag the brands' own domains or ordinary words
  const { brandImpersonation } = await import("../lib/brands");
  check(
    "brand check: real domains and lookalike-free names stay clean",
    !brandImpersonation("paypal.com") && !brandImpersonation("www.royalmail.com") && !brandImpersonation("start-ups.com") &&
      !brandImpersonation("appleby-builders.co.uk") && !brandImpersonation("gmail.com") &&
      brandImpersonation("paypal.com.secure-login.net")?.kind === "name" &&
      brandImpersonation("amaz0n.co")?.kind === "typo" && brandImpersonation("ups-tracking-fee.com")?.kind === "name",
    "brand check mismatch"
  );

  // 71. Account, blackmail and advance-fee scams get their own verdicts and advice
  const text = "Some message text long enough to be analysed by the checker.";
  const r71 = await assess({ message: text }, { scenario: "account_alert", safeAccountTransfer: true });
  check("safe-account transfer -> critical, no reply suggested", r71.risk_level === "critical_risk" && !r71.suggested_reply, r71.risk_level);
  const r71b = await assess({ message: text }, { scenario: "other", blackmailThreat: true, cryptoDeposit: true });
  check(
    "blackmail -> critical, own category, don't-pay advice, no reply",
    r71b.risk_level === "critical_risk" && r71b.scenario === "blackmail" && !r71b.suggested_reply &&
      r71b.guidance.dont.some((d) => /Don't pay/.test(d)),
    JSON.stringify(r71b.guidance)
  );
  for (const [key, want] of [
    ["verificationCodeRequest", "critical_risk"], ["moneyRecoveryOffer", "high_risk"],
    ["onlineContactMoneyRequest", "high_risk"], ["checkerManipulation", "high_risk"],
    ["accountProblemLink", "some_concerns"], ["wrongNumberOpener", "some_concerns"],
  ] as const) {
    const r = await assess({ message: text }, { scenario: "other", [key]: true });
    check(`${key} alone -> ${want}`, r.risk_level === want, r.risk_level);
  }

  // 72. Stacked evidence
  const r72 = await assess({ message: text }, { unexpectedChargeCallback: true, urgencyOrSecrecy: true });
  check("unexpected charge + urgent callback -> high", r72.risk_level === "high_risk", r72.risk_level);
  const r72b = await assess({ message: text }, { platformSwitchPressure: true, vagueRoleHighPay: true, genericMassMessage: true });
  check("one strong + two wording signs -> high", r72b.risk_level === "high_risk", r72b.risk_level);
  const r72c = await assess(
    { message: text, applicationLink: "https://billing-update.example/x" },
    { scenario: "account_alert", accountProblemLink: true, companyNamed: "Streamflix" }
  );
  check("account link on an unrelated domain -> high", r72c.risk_level === "high_risk", r72c.risk_level);

  // 73. Links written without https:// are found; ordinary text isn't
  const { extractContactsFromMessage } = await import("../lib/extract");
  const linksIn = (m: string) => extractContactsFromMessage(m).links.join(" ");
  check(
    "bare links extracted, abbreviations and file names ignored",
    linksIn("Pay at gov-claims.com/start. Or is.gd/x8T") === "https://gov-claims.com/start https://is.gd/x8T" &&
      linksIn("Finish today.Please see report.pdf, e.g. node.js or bob@acme.com") === "",
    linksIn("Finish today.Please see report.pdf, e.g. node.js or bob@acme.com")
  );

  // 74. A malformed classifier reply keeps its signals
  const r74 = sanitizeSignals(parseSignals('{\n"scenario": "account_alert",\n"safeAccountTransfer": true,\n"evidence": {\n"safeAccountTransfer": "a "safe" account"\n}\n}'));
  check("unescaped quote in evidence doesn't lose the scan", r74.safeAccountTransfer === true && r74.scenario === "account_alert", JSON.stringify(r74));

  console.log(failures ? `\n${failures} failure(s)` : "\nAll acceptance checks passed");
  process.exit(failures ? 1 : 0);
}

main();
