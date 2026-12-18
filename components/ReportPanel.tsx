"use client";

import { useState } from "react";
import { Report } from "@/lib/types";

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

const PLATFORMS: Channel[] = [
  { name: "LinkedIn", detail: "On their profile or message: More → Report. They aren't told who reported them." },
  { name: "WhatsApp", detail: "Open the chat → tap their name → Report. You can block at the same time." },
  { name: "Telegram", detail: "Open their profile → ⋯ → Report, or forward details to @notoscam." },
  { name: "Email", detail: "Use your email app's “Report phishing” or “Report spam” option, then delete it." },
];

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

export default function ReportPanel({ report }: { report: Report }) {
  const [region, setRegion] = useState<Region>(guessRegion);
  if (!shouldShowReport(report)) return null;
  const urgent = report.risk_level !== "some_concerns";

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
        {CHANNELS[region].map((c) => (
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
