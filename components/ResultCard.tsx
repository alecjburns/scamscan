"use client";

import { flagDetail, flagSeverity, splitQuote } from "@/lib/flagDetails";
import { useState } from "react";
import { Finding, Report, Scenario } from "@/lib/types";
import RiskBadge, { riskLabel } from "./RiskBadge";
import ReportPanel from "./ReportPanel";

const SCENARIO_LABEL: Record<Scenario, string | null> = {
  job: "a job or recruiter approach",
  rental: "a rental or landlord approach",
  marketplace: "a marketplace buyer or seller",
  delivery_toll: "a delivery, toll or fine text",
  family_impersonation: "someone claiming to be family or a friend",
  romance_investment: "an online contact or investment approach",
  business_payment: "a business payment or invoice request",
  account_alert: "a bank, account or tech-support alert",
  blackmail: "a blackmail threat",
  advance_fee: "a prize, loan or money-recovery offer",
  other: null,
};

export type ScanContacts = { emails: string[]; links: string[]; phones?: string[] };

const CONFIDENCE_COPY: Record<Report["confidence"], string> = {
  high: "Higher confidence — your extra details backed up the message-level signals.",
  medium: "Medium confidence — consistent signals, but we never call anything definitively safe.",
  low: "Lower confidence — we had little beyond the message text.",
};

const SEVERITY_LABEL = { serious: "Serious", warning: "Warning sign", minor: "Minor" } as const;
const SEVERITY_ORDER = { serious: 0, warning: 1, minor: 2 } as const;
const SEVERITY_STYLE = {
  serious: "bg-[var(--r-high)]/10 text-[var(--r-high)]",
  warning: "bg-amber-500/10 text-amber-800",
  minor: "bg-ink/5 text-muted",
} as const;

function FindingList({
  title,
  items,
  markerColor,
  detailed = false,
}: {
  title: string;
  items: Finding[];
  markerColor: string;
  detailed?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3 className="font-[family-name:var(--font-display)] text-sm font-medium tracking-wide text-ink">
        {title}
      </h3>
      <ul className={detailed ? "mt-3 space-y-3" : "mt-2 space-y-2"}>
        {(detailed ? [...items].sort((a, b) => SEVERITY_ORDER[flagSeverity(a.id)] - SEVERITY_ORDER[flagSeverity(b.id)]) : items).map((f) => {
          if (!detailed) {
            return (
              <li key={f.id} className="flex gap-2.5 text-[15px] leading-relaxed text-ink">
                <span
                  className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: markerColor }}
                  aria-hidden="true"
                />
                {f.explanation}
              </li>
            );
          }
          const sev = flagSeverity(f.id);
          const detail = flagDetail(f.id);
          const { text, quote } = splitQuote(f.explanation);
          return (
            <li key={f.id} className="rounded-[var(--radius-input)] border border-line bg-bg/60 px-3.5 py-3">
              <div>
                <div className="min-w-0">
                  <span className={`mb-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${SEVERITY_STYLE[sev]}`}>
                    {SEVERITY_LABEL[sev]}
                  </span>
                  <p className="text-[15px] leading-relaxed text-ink">{text}</p>
                  {quote && (
                    <p className="mt-1.5 border-l-2 border-line pl-2.5 text-sm italic text-muted">
                      They wrote: “{quote}”
                    </p>
                  )}
                  {detail && (
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
                      <span className="font-medium text-ink/80">Why it matters: </span>
                      {detail.why}
                    </p>
                  )}
                  {detail?.doThis && (
                    <p className="mt-1 text-sm leading-relaxed text-muted">
                      <span className="font-medium text-ink/80">What to do: </span>
                      {detail.doThis}
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function buildCopyText(report: Report): string {
  const lines = [
    `ScamScan result: ${riskLabel(report.risk_level)} (${report.confidence} confidence)`,
    "",
    report.recommended_action,
    "",
    "Do:",
    ...report.guidance.do.map((d) => `• ${d}`),
    "",
    "Don't:",
    ...report.guidance.dont.map((d) => `• ${d}`),
  ];
  if (report.findings.concerning.length) {
    lines.push("", "Concerns:", ...report.findings.concerning.map((f) => `• ${f.explanation}`));
  }
  if (report.predicted_next) {
    lines.push("", `Their likely next move: ${report.predicted_next}`);
  }
  if (report.suggested_reply) {
    lines.push(
      "",
      report.suggested_reply.mode === "dont_reply"
        ? "Best reply: none. If you must close the conversation:"
        : "Suggested reply:",
      `"${report.suggested_reply.text}"`
    );
  }
  lines.push("", "This is an aid, not proof a role is real or that a person is a scammer.");
  return lines.join("\n");
}

function SuggestedReplyCard({ reply }: { reply: NonNullable<Report["suggested_reply"]> }) {
  const [copied, setCopied] = useState(false);

  async function copyReply() {
    try {
      await navigator.clipboard.writeText(reply.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard denied */
    }
  }

  return (
    <div className="mt-6 rounded-[var(--radius-input)] border border-line bg-bg/60 px-3.5 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-accent-ink">
        {reply.mode === "dont_reply" ? "What to say back: nothing" : "What to say back"}
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{reply.note}</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
        <blockquote className="flex-1 rounded-[var(--radius-input)] border border-dashed border-line bg-surface px-3 py-2.5 text-[15px] leading-relaxed text-ink">
          &ldquo;{reply.text}&rdquo;
        </blockquote>
        <button
          type="button"
          onClick={copyReply}
          className="min-h-10 shrink-0 rounded-[var(--radius-input)] border border-line px-3 py-2 text-sm text-ink transition-colors hover:border-accent hover:text-accent-ink sm:min-h-0 sm:py-1.5"
        >
          {copied ? "Copied" : "Copy reply"}
        </button>
      </div>
    </div>
  );
}

function GuidanceLists({ report }: { report: Report }) {
  const { do: dos, dont } = report.guidance;
  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="font-[family-name:var(--font-display)] text-sm font-medium tracking-wide text-ink">
        What to do next
      </h3>
      <p className="mt-2 text-[15px] leading-relaxed text-ink">{report.recommended_action}</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[var(--radius-input)] border border-line bg-bg/60 px-3.5 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-accent-ink">Do</p>
          <ul className="mt-2 space-y-2">
            {dos.map((item) => (
              <li key={item} className="flex gap-2 text-sm leading-relaxed text-ink">
                <span className="mt-0.5 shrink-0 font-medium text-accent" aria-hidden="true">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[var(--radius-input)] border border-line bg-bg/60 px-3.5 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--r-high)]">
            Don&rsquo;t
          </p>
          <ul className="mt-2 space-y-2">
            {dont.map((item) => (
              <li key={item} className="flex gap-2 text-sm leading-relaxed text-ink">
                <span className="mt-0.5 shrink-0 font-medium text-[var(--r-high)]" aria-hidden="true">
                  ✕
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function ResultCard({
  report,
  shareToken,
  contacts,
}: {
  report: Report;
  shareToken?: string;
  /** Sender details from the scan, used to fill in the ready-to-send report. */
  contacts?: ScanContacts;
}) {
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const sparseFindings =
    report.findings.concerning.length === 0 &&
    report.findings.positive.length === 0 &&
    report.findings.unverified.length <= 1;

  const concerningTitle =
    report.risk_level === "high_risk" || report.risk_level === "critical_risk"
      ? "Red flags"
      : "Concerns";

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(buildCopyText(report));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  async function copyShareLink() {
    if (!shareToken) return;
    const url = `${window.location.origin}/r/${shareToken}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: "ScamScan result",
          text: `ScamScan result: ${riskLabel(report.risk_level)}`,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      /* user cancelled share sheet, or clipboard denied */
    }
  }

  const postFeedback = (body: Record<string, unknown>) =>
    fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, risk_level: report.risk_level }),
    }).catch(() => {});

  // The vote counts on click; the note is an optional follow-up.
  function vote(useful: "up" | "down") {
    if (feedback) return;
    setFeedback(useful);
    postFeedback({ useful });
  }

  async function sendFeedback() {
    if (!feedback || feedbackBusy || !feedbackNote.trim()) return;
    setFeedbackBusy(true);
    try {
      await postFeedback({ useful: feedback, note: feedbackNote.trim(), note_only: true });
    } catch {
      /* still thank them */
    } finally {
      setFeedbackSent(true);
      setFeedbackBusy(false);
    }
  }

  return (
    <div
      className="rounded-[var(--radius-card)] border border-line bg-surface/95 p-4 backdrop-blur-[2px] sm:p-7"
      style={{ boxShadow: "var(--shadow-card)" }}
      role="region"
      aria-label="Scan result"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <RiskBadge level={report.risk_level} />
          {report.scenario && SCENARIO_LABEL[report.scenario] && (
            <p className="mt-2 text-sm text-muted">
              Looks like {SCENARIO_LABEL[report.scenario]}
              {report.quick_check ? " · quick check of the details you pasted" : ""}
            </p>
          )}
          {!report.scenario && report.quick_check && (
            <p className="mt-2 text-sm text-muted">Quick check of the details you pasted</p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={copySummary}
            className="min-h-10 rounded-[var(--radius-input)] border border-line px-3 py-2 text-sm text-ink transition-colors hover:border-accent hover:text-accent-ink sm:min-h-0 sm:py-1.5"
          >
            {copied ? "Copied" : "Copy summary"}
          </button>
          {shareToken && (
            <button
              type="button"
              onClick={copyShareLink}
              className="min-h-10 rounded-[var(--radius-input)] border border-line px-3 py-2 text-sm text-ink transition-colors hover:border-accent hover:text-accent-ink sm:min-h-0 sm:py-1.5"
            >
              {linkCopied ? "Link copied" : "Share result"}
            </button>
          )}
        </div>
      </div>
      <p className="mt-3 text-sm text-muted">{CONFIDENCE_COPY[report.confidence]}</p>
      {report.classifier_failed && (
        <p
          className="mt-3 rounded-[var(--radius-input)] border border-dashed border-line bg-bg px-3 py-2.5 text-sm leading-relaxed text-ink"
          role="status"
        >
          The AI wording check didn&rsquo;t complete — this isn&rsquo;t about how much you filled
          in. Scan again in a moment and the message analysis should run.
        </p>
      )}

      <div className="mt-6 space-y-6">
        <FindingList
          title={concerningTitle}
          items={report.findings.concerning}
          markerColor="var(--r-high)"
          detailed
        />
        <FindingList
          title="Looking okay"
          items={report.findings.positive}
          markerColor="var(--accent)"
        />
        <FindingList
          title="Gaps"
          items={report.findings.unverified}
          markerColor="var(--muted)"
        />
        {sparseFindings && report.checks_run?.length > 0 && (
          <section>
            <h3 className="font-[family-name:var(--font-display)] text-sm font-medium tracking-wide text-ink">
              What we checked
            </h3>
            <ul className="mt-2 space-y-2">
              {report.checks_run.map((c) => (
                <li key={c} className="flex gap-2.5 text-[15px] leading-relaxed text-muted">
                  <span
                    className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-line"
                    aria-hidden="true"
                  />
                  {c}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {report.predicted_next && (
        <div className="mt-6 rounded-[var(--radius-input)] border border-dashed border-line bg-bg px-3.5 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-accent-ink">
            Their likely next move
          </p>
          <p className="mt-1.5 text-[15px] leading-relaxed text-ink">{report.predicted_next}</p>
        </div>
      )}

      {report.suggested_reply && <SuggestedReplyCard reply={report.suggested_reply} />}

      <GuidanceLists report={report} />

      <ReportPanel report={report} contacts={contacts} />

      <div className="mt-6 border-t border-line pt-4">
        {feedbackSent ? (
          <p className="text-sm text-muted">Thanks — that helps us improve the checks.</p>
        ) : feedback ? (
          <p className="text-sm text-muted">Thanks — noted. Tell us more below if you like.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted">Does this verdict look right to you?</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => vote("up")}
                aria-pressed={feedback === "up"}
                aria-label="Yes, the verdict looks right"
                className={`min-h-10 rounded-[var(--radius-input)] border px-3 py-2 text-sm transition-colors sm:min-h-0 sm:py-1.5 ${
                  feedback === "up"
                    ? "border-accent bg-accent/5 text-accent-ink"
                    : "border-line text-muted hover:border-accent hover:text-accent-ink"
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => vote("down")}
                aria-pressed={feedback === "down"}
                aria-label="No, the verdict looks wrong"
                className={`min-h-10 rounded-[var(--radius-input)] border px-3 py-2 text-sm transition-colors sm:min-h-0 sm:py-1.5 ${
                  feedback === "down"
                    ? "border-accent bg-accent/5 text-accent-ink"
                    : "border-line text-muted hover:border-accent hover:text-accent-ink"
                }`}
              >
                No
              </button>
            </div>
          </div>
        )}
        {feedback && !feedbackSent && (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={feedbackNote}
              onChange={(e) => setFeedbackNote(e.target.value)}
              placeholder={feedback === "down" ? "What did we get wrong? (optional)" : "Anything to add? (optional)"}
              className="min-h-10 flex-1 rounded-[var(--radius-input)] border border-line bg-bg px-3 py-2.5 text-base text-ink placeholder:text-muted sm:min-h-0 sm:py-2 sm:text-sm"
            />
            <button
              type="button"
              disabled={feedbackBusy || !feedbackNote.trim()}
              onClick={sendFeedback}
              className="min-h-10 rounded-[var(--radius-input)] bg-accent px-4 py-2.5 text-sm font-medium text-white hover:bg-accent-ink disabled:opacity-50 sm:min-h-0 sm:py-2"
            >
              {feedbackBusy ? "Sending…" : "Send"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
