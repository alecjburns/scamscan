"use client";

import { useState } from "react";
import { Report, Scenario } from "@/lib/types";
import { track } from "@/lib/track";
import type { ScanContacts } from "./ResultCard";

type Region = "us" | "uk" | "ca" | "au" | "in" | "other";

const REGIONS: Array<{ id: Region; label: string }> = [
  { id: "us", label: "United States" },
  { id: "uk", label: "United Kingdom" },
  { id: "ca", label: "Canada" },
  { id: "au", label: "Australia" },
  { id: "in", label: "India" },
  { id: "other", label: "Somewhere else" },
];

type Channel = { name: string; href?: string; detail: string };

/** Official reporting channels only — no third-party "recovery" services,
 * which are themselves a common follow-on scam. */
const CHANNELS: Record<Region, Channel[]> = {
  us: [
    { name: "FTC — ReportFraud.ftc.gov", href: "https://reportfraud.ftc.gov/", detail: "Job and business-opportunity scams" },
    { name: "FBI — IC3.gov", href: "https://www.ic3.gov/", detail: "Especially if money or crypto was sent" },
  ],
  uk: [
    { name: "Action Fraud", href: "https://www.actionfraud.police.uk/", detail: "England, Wales and Northern Ireland (in Scotland, call Police Scotland on 101)" },
    { name: "Forward scam emails", detail: "To report@phishing.gov.uk — scam texts can be forwarded free to 7726" },
  ],
  ca: [
    { name: "Canadian Anti-Fraud Centre", href: "https://antifraudcentre-centreantifraude.ca/", detail: "Online report or 1-888-495-8501" },
  ],
  au: [
    { name: "Scamwatch", href: "https://www.scamwatch.gov.au/report-a-scam", detail: "Report the scam approach" },
    { name: "ReportCyber", href: "https://www.cyber.gov.au/report-and-recover/report", detail: "If you lost money or your identity was used" },
  ],
  in: [
    { name: "National Cyber Crime Reporting Portal", href: "https://cybercrime.gov.in/", detail: "Or call the 1930 helpline quickly if money was sent" },
  ],
  other: [
    { name: "econsumer.gov", href: "https://www.econsumer.gov/", detail: "International scam reporting shared with consumer agencies in many countries" },
    { name: "Your local police", detail: "Most national police forces take online fraud reports" },
  ],
};

/** Extra official channels that fit a particular kind of scam, shown first. */
const SCENARIO_CHANNELS: Partial<Record<Scenario, Partial<Record<Region, Channel[]>>>> = {
  delivery_toll: {
    uk: [{ name: "Forward the text to 7726", detail: "Free on UK networks — it goes to your mobile provider's spam team. Then delete it." }],
    us: [{ name: "Forward the text to 7726 (SPAM)", detail: "Supported by major US carriers. Then delete it." }],
  },
  romance_investment: {
    uk: [{ name: "FCA ScamSmart", href: "https://www.fca.org.uk/scamsmart", detail: "Check and report investment firms and platforms" }],
    us: [{ name: "SEC tips and complaints", href: "https://www.sec.gov/tcr", detail: "Investment and crypto platform fraud" }],
  },
  account_alert: {
    uk: [
      { name: "Call your bank on 159", detail: "Connects you to most UK banks — do it straight away if you shared details or moved money" },
      { name: "Forward the text to 7726", detail: "Free on UK networks. Then delete it." },
    ],
    us: [{ name: "Call the number on your bank card", detail: "Straight away if you shared details or moved money" }],
  },
  business_payment: {
    uk: [{ name: "Call your bank on 159", detail: "Stop Scams UK's number connects you to most UK banks — do it straight away if a payment went out" }],
    us: [{ name: "Call your bank now", detail: "Ask them to recall the transfer, then report it at IC3.gov — speed matters most" }],
  },
};

const PLATFORMS: Channel[] = [
  { name: "LinkedIn", detail: "On their profile or message: More → Report. They aren't told who reported them." },
  { name: "WhatsApp", detail: "Open the chat → tap their name → Report. You can block at the same time." },
  { name: "Telegram", detail: "Open their profile → ⋯ → Report, or forward details to @notoscam." },
  { name: "Email", detail: "Use your email app's “Report phishing” or “Report spam” option, then delete it." },
  { name: "Text message", detail: "Forward it to 7726 (UK and US), then block the number and delete it." },
  { name: "Marketplaces (Facebook, Vinted, eBay, Gumtree…)", detail: "Open the conversation or listing → Report. Keep all payment inside the platform." },
  { name: "Dating and social apps", detail: "Open their profile → Report or Block. Apps act faster when several people report the same account." },
];

const SCENARIO_WORDS: Record<Scenario, string> = {
  job: "a job or recruiter approach",
  rental: "a rental / landlord approach",
  marketplace: "a marketplace buyer or seller",
  delivery_toll: "a delivery, toll or fine text",
  family_impersonation: "someone claiming to be family or a friend",
  romance_investment: "an online contact or investment approach",
  business_payment: "a business payment or invoice request",
  account_alert: "a bank, account or tech-support alert",
  blackmail: "a blackmail threat",
  advance_fee: "a prize, loan or money-recovery offer",
  other: "an unsolicited message",
};

/** Plain text a person can paste into a police, consumer-agency or platform
 * report form. Links are shown with [.] so nobody taps them by accident. */
export function buildReportText(report: Report, contacts?: ScanContacts): string {
  const defang = (u: string) => u.replace(/\./g, "[.]").replace(/^http/i, "hxxp");
  const uniq = (xs: string[] = []) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))];
  const emails = uniq(contacts?.emails);
  const links = uniq(contacts?.links);
  const lines = [
    "I'd like to report a suspected scam approach.",
    "",
    `Date I received it: ${new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}`,
    `What it was: ${SCENARIO_WORDS[report.scenario ?? "other"]}`,
  ];
  if (emails.length) lines.push(`Email address(es) used: ${emails.join(", ")}`);
  if (links.length) lines.push(`Link(s) sent (made unclickable): ${links.map(defang).join(", ")}`);
  const phones = uniq(contacts?.phones);
  lines.push(
    phones.length
      ? `Phone number(s) used: ${phones.join(", ")}`
      : "Phone number / account name used: [add if you have it]"
  );
  if (report.findings.concerning.length) {
    lines.push("", "What made me suspicious:");
    for (const f of report.findings.concerning.slice(0, 8)) lines.push(`- ${f.explanation}`);
  }
  lines.push(
    "",
    "Have I lost money or shared personal details? [say no, or add what, when, how much and how it was paid]",
    "",
    "I've kept the original messages and can provide screenshots."
  );
  return lines.join("\n");
}

function CopyReport({ report, contacts }: { report: Report; contacts?: ScanContacts }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const text = buildReportText(report, contacts);
  async function copy() {
    track("report_copied");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setOpen(true);
    }
  }
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={copy}
          className="min-h-10 rounded-[var(--radius-input)] border border-accent px-3 py-2 text-sm font-medium text-accent-ink transition-colors hover:bg-accent/5"
        >
          {copied ? "Report copied — paste it into the form" : "Copy a ready-to-send report"}
        </button>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="text-sm text-muted underline decoration-line underline-offset-2"
        >
          {open ? "Hide" : "Preview"}
        </button>
      </div>
      {open && (
        <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-[var(--radius-input)] border border-line bg-surface p-3 text-[13px] leading-relaxed text-ink">
          {text}
        </pre>
      )}
    </div>
  );
}

function guessRegion(): Region {
  if (typeof navigator === "undefined") return "us";
  const region = (navigator.language.split("-")[1] ?? "").toLowerCase();
  if (region === "gb") return "uk";
  if (["us", "ca", "au", "in"].includes(region)) return region as Region;
  return navigator.language.toLowerCase().startsWith("en") ? "us" : "other";
}

export function shouldShowReport(report: Report) {
  return (
    report.risk_level === "some_concerns" ||
    report.risk_level === "high_risk" ||
    report.risk_level === "critical_risk"
  );
}

export default function ReportPanel({
  report,
  contacts,
}: {
  report: Report;
  contacts?: ScanContacts;
}) {
  const [region, setRegion] = useState<Region>(guessRegion);
  if (!shouldShowReport(report)) return null;
  const urgent = report.risk_level !== "some_concerns";
  const channels = [
    ...((report.scenario && SCENARIO_CHANNELS[report.scenario]?.[region]) || []),
    ...CHANNELS[region],
  ];

  return (
    <section className="mt-6 rounded-[var(--radius-input)] border border-line bg-bg px-3.5 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-[family-name:var(--font-display)] text-sm font-medium tracking-wide text-ink">
          {urgent ? "Report it" : "If it turns out to be a scam, report it"}
        </h3>
        <label className="flex items-center gap-2 text-sm text-muted">
          <span>Where are you?</span>
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as Region)}
            className="min-h-10 rounded-[var(--radius-input)] border border-line bg-surface px-2 py-1.5 text-sm text-ink sm:min-h-0"
          >
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">
        Reports help platforms and investigators shut these approaches down. Ignore anyone offering
        to &ldquo;recover&rdquo; lost money for a fee — that&rsquo;s a common second scam.
      </p>
      <ul className="mt-3 space-y-2">
        {channels.map((c) => (
          <li key={c.name} className="text-[15px] leading-relaxed text-ink">
            {c.href ? (
              <a
                href={c.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-accent-ink underline decoration-line underline-offset-2 hover:decoration-accent"
              >
                {c.name}
              </a>
            ) : (
              <span className="font-medium">{c.name}</span>
            )}
            <span className="text-muted"> — {c.detail}</span>
          </li>
        ))}
      </ul>
      <CopyReport report={report} contacts={contacts} />
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-accent-ink">Report it on the app they used</summary>
        <ul className="mt-2 space-y-1.5">
          {PLATFORMS.map((p) => (
            <li key={p.name} className="leading-relaxed text-ink">
              <span className="font-medium">{p.name}:</span>{" "}
              <span className="text-muted">{p.detail}</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
