import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import RiskBadge from "@/components/RiskBadge";
import { decodeShareToken } from "@/lib/share";
import { Finding } from "@/lib/types";

export const metadata: Metadata = {
  title: "Shared scan result — ScamScan",
  description: "A ScamScan risk assessment shared by someone checking a recruiter approach.",
  robots: { index: false, follow: false },
};

function Findings({ title, items, markerColor }: { title: string; items: Finding[]; markerColor: string }) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3 className="font-[family-name:var(--font-display)] text-sm font-medium tracking-wide text-ink">
        {title}
      </h3>
      <ul className="mt-2 space-y-2">
        {items.map((f) => (
          <li key={f.id} className="flex gap-2.5 text-[15px] leading-relaxed text-ink">
            <span
              className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: markerColor }}
              aria-hidden="true"
            />
            {f.explanation}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function SharedReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = decodeShareToken(decodeURIComponent(token));

  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      {!shared ? (
        <article className="ss-rise">
          <h1 className="font-[family-name:var(--font-display)] text-[1.85rem] font-medium tracking-tight text-ink">
            This shared result has expired
          </h1>
          <p className="mt-3 max-w-[36rem] text-[15px] leading-relaxed text-muted">
            Shared results expire after 30 days, and links can&rsquo;t be modified without
            breaking. If someone sent you this to check a recruiter message, run a fresh scan —
            it takes under a minute.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-[var(--radius-input)] bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-ink"
          >
            Run a scan
          </Link>
        </article>
      ) : (
        <article className="ss-rise">
          <p className="text-sm font-medium tracking-wide text-accent-ink">Shared scan result</p>
          <p className="mt-2 max-w-[36rem] text-sm leading-relaxed text-muted">
            Someone shared this ScamScan assessment with you. It reflects only what they pasted at
            the time — scanned {new Date(shared.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.
          </p>

          <div
            className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface/95 p-4 sm:p-7"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <RiskBadge level={shared.report.risk_level} />

            <div className="mt-6 space-y-6">
              <Findings
                title={
                  shared.report.risk_level === "high_risk" || shared.report.risk_level === "critical_risk"
                    ? "Red flags"
                    : "Concerns"
                }
                items={shared.report.findings.concerning}
                markerColor="var(--r-high)"
              />
              <Findings title="Looking okay" items={shared.report.findings.positive} markerColor="var(--accent)" />
              <Findings title="Gaps" items={shared.report.findings.unverified} markerColor="var(--muted)" />
            </div>

            {shared.report.predicted_next && (
              <div className="mt-6 rounded-[var(--radius-input)] border border-dashed border-line bg-bg px-3.5 py-3">
                <p className="text-xs font-medium uppercase tracking-wide text-accent-ink">
                  Their likely next move
                </p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-ink">
                  {shared.report.predicted_next}
                </p>
              </div>
            )}

            {shared.report.suggested_reply && (
              <div className="mt-6 rounded-[var(--radius-input)] border border-line bg-bg/60 px-3.5 py-3">
                <p className="text-xs font-medium uppercase tracking-wide text-accent-ink">
                  {shared.report.suggested_reply.mode === "dont_reply"
                    ? "What to say back: nothing"
                    : "What to say back"}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {shared.report.suggested_reply.note}
                </p>
                <blockquote className="mt-3 rounded-[var(--radius-input)] border border-dashed border-line bg-surface px-3 py-2.5 text-[15px] leading-relaxed text-ink">
                  &ldquo;{shared.report.suggested_reply.text}&rdquo;
                </blockquote>
              </div>
            )}

            <div className="mt-6 border-t border-line pt-5">
              <h3 className="font-[family-name:var(--font-display)] text-sm font-medium tracking-wide text-ink">
                What to do next
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">
                {shared.report.recommended_action}
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-[var(--radius-input)] border border-line bg-bg/60 px-3.5 py-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-accent-ink">Do</p>
                  <ul className="mt-2 space-y-2">
                    {shared.report.guidance.do.map((item) => (
                      <li key={item} className="flex gap-2 text-sm leading-relaxed text-ink">
                        <span className="mt-0.5 shrink-0 font-medium text-accent" aria-hidden="true">✓</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-[var(--radius-input)] border border-line bg-bg/60 px-3.5 py-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--r-high)]">Don&rsquo;t</p>
                  <ul className="mt-2 space-y-2">
                    {shared.report.guidance.dont.map((item) => (
                      <li key={item} className="flex gap-2 text-sm leading-relaxed text-ink">
                        <span className="mt-0.5 shrink-0 font-medium text-[var(--r-high)]" aria-hidden="true">✕</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface/90 p-5">
            <p className="text-sm leading-relaxed text-muted">
              Got a suspicious recruiter message of your own? Paste it into ScamScan for a free,
              private check — nothing you paste is stored.
            </p>
            <Link
              href="/"
              className="mt-3 inline-flex rounded-[var(--radius-input)] bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-ink"
            >
              Check a message
            </Link>
          </div>
        </article>
      )}

      <SiteFooter />
    </main>
  );
}
