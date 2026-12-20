"use client";

import { useState } from "react";
import { Report } from "@/lib/types";
import { track } from "@/lib/track";

const RISKY: Report["risk_level"][] = ["some_concerns", "high_risk", "critical_risk"];
const lines = (s: string) => s.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);

/** Opt-in: after a risky result, the user can choose to share the sender's
 * details so ScamScan can spot repeat scammers. Nothing is sent unless they
 * press the button; they can edit or clear any field first. */
export default function ShareDetails({
  report,
  shareToken,
  emails,
  links,
  phones,
  company,
}: {
  report: Report;
  shareToken?: string;
  emails: string[];
  links: string[];
  phones: string[];
  company: string;
}) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({
    senderName: "",
    company,
    emails: [...new Set(emails)].join("\n"),
    phones: [...new Set(phones)].join("\n"),
    links: [...new Set(links)].join("\n"),
  });
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  if (!shareToken || !RISKY.includes(report.risk_level)) return null;

  async function send() {
    setState("sending");
    try {
      const res = await fetch("/api/report-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: shareToken,
          senderName: f.senderName,
          company: f.company,
          emails: lines(f.emails),
          phones: lines(f.phones),
          links: lines(f.links),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't send");
      setState("done");
      track("details_shared");
    } catch (e) {
      setState("error");
      setMsg(e instanceof Error ? e.message : "Couldn't send");
    }
  }

  const input = "mt-1 w-full rounded-[var(--radius-input)] border border-line bg-bg px-2.5 py-1.5 text-sm text-ink";

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-4">
      {state === "done" ? (
        <p className="text-sm text-ink">Thanks — that helps us spot the same scammer when they try again.</p>
      ) : !open ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-ink">
            <span className="font-medium">Help warn others.</span>{" "}
            <span className="text-muted">Share this sender’s details so we can spot repeat scammers.</span>
          </p>
          <button type="button" onClick={() => setOpen(true)}
            className="rounded-[var(--radius-pill)] border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-accent">
            Share their details
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm font-medium text-ink">Share the sender’s details</p>
          <p className="text-xs text-muted">
            Only what’s below is sent — edit or clear anything first. Don’t include your own details.
            Scammers often use stolen names and real company names, so this is kept as “reported,
            unverified” for up to 12 months and isn’t published.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-muted">Name they used
              <input className={input} value={f.senderName} maxLength={60}
                onChange={(e) => setF({ ...f, senderName: e.target.value })} />
            </label>
            <label className="text-xs text-muted">Company or organisation they claimed
              <input className={input} value={f.company} maxLength={80}
                onChange={(e) => setF({ ...f, company: e.target.value })} />
            </label>
            <label className="text-xs text-muted">Their email addresses (one per line)
              <textarea rows={2} className={input} value={f.emails}
                onChange={(e) => setF({ ...f, emails: e.target.value })} />
            </label>
            <label className="text-xs text-muted">Their phone numbers
              <textarea rows={2} className={input} value={f.phones}
                onChange={(e) => setF({ ...f, phones: e.target.value })} />
            </label>
            <label className="text-xs text-muted sm:col-span-2">Links they sent
              <textarea rows={2} className={input} value={f.links}
                onChange={(e) => setF({ ...f, links: e.target.value })} />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={send} disabled={state === "sending"}
              className="rounded-[var(--radius-pill)] bg-accent px-4 py-1.5 text-sm font-medium text-white disabled:opacity-60">
              {state === "sending" ? "Sending…" : "Share these details"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="text-xs text-muted underline">
              Cancel
            </button>
            {state === "error" && <span className="text-xs text-red-700">{msg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
