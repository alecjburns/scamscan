import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "How ScamScan decides — Methodology",
  description:
    "How ScamScan scores a recruiter message: AI extracts wording signals, deterministic rules assign the verdict. What we check, what we never claim.",
};

const SIGNALS = [
  "Upfront payment or equipment fees",
  "Cryptocurrency deposits or transfers",
  "Task-scam structure (top up an account to \u201Cearn\u201D)",
  "Requests to install software or share credentials",
  "Pressure to move to WhatsApp/Telegram",
  "Offers with no real interview",
  "Early requests for bank or identity details",
  "High pay for a vaguely described role",
  "Generic mass-send wording",
  "Unusual urgency or secrecy",
  "Claims of a senior role (checked against profile activity)",
];

export default function MethodologyPage() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Methodology</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium tracking-tight text-ink sm:text-3xl">
          How ScamScan decides
        </h1>
        <p className="mt-3 max-w-[36rem] text-[15px] leading-relaxed text-muted">
          The short version: AI reads the wording, but it never decides the verdict. Every risk
          level comes from fixed, auditable rules — so the same evidence always produces the same
          answer.
        </p>

        <section className="mt-10 space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-medium tracking-tight text-ink">
            Step 1 — The AI extracts signals, nothing more
          </h2>
          <p className="text-[15px] leading-relaxed text-ink">
            Your pasted message (or attached screenshot) goes once to Anthropic&rsquo;s Claude,
            which answers one narrow question: which known scam wording patterns appear in this
            text? It returns true/false flags with short supporting quotes. It is explicitly
            forbidden from guessing facts about the world — whether a company exists, whether a
            person is real, or whether a link is malicious — and it never outputs a risk level.
          </p>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {SIGNALS.map((s) => (
              <li key={s} className="flex gap-2 text-sm leading-relaxed text-muted">
                <span className="mt-0.5 text-accent" aria-hidden="true">
                  •
                </span>
                {s}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-medium tracking-tight text-ink">
            Step 2 — Deterministic checks add independent evidence
          </h2>
          <p className="text-[15px] leading-relaxed text-ink">
            Alongside the wording signals, plain code checks the things code checks best: whether
            contact domains match the company&rsquo;s official site or imitate it (lookalike
            detection), how recently domains were registered (public RDAP records), whether links
            hide behind shorteners or silently redirect somewhere else, whether a URL is on
            Google&rsquo;s Safe Browsing blocklist, and how your reported LinkedIn profile
            observations line up.
          </p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-medium tracking-tight text-ink">
            Step 3 — Fixed rules assign the verdict
          </h2>
          <p className="text-[15px] leading-relaxed text-ink">
            A small set of hard rules decides the risk level. Some evidence is decisive on its
            own: any request to pay upfront, deposit crypto, move money through your accounts, or
            install software forces a Dangerous verdict no matter how good everything else looks —
            a polished profile can&rsquo;t launder a payment request. Otherwise, strong signals
            (like a domain mismatch or off-platform pressure) and soft signals (like vague
            high-pay wording) combine on a fixed scale. If there isn&rsquo;t enough evidence, we
            say so instead of guessing.
          </p>
        </section>

        <section className="mt-10 space-y-3 rounded-[var(--radius-card)] border border-line bg-surface/90 p-5">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
            What ScamScan never does
          </h2>
          <ul className="space-y-2">
            {[
              "Never calls a result \u201Csafe\u201D — a clean scan means we found no red flags in what you provided, not that the role is real.",
              "Never claims a person is or isn't a scammer — it assesses the interaction, not the individual.",
              "Never stores your message or screenshot — content goes once to Anthropic for classification and is not retained by ScamScan.",
              "Never scrapes LinkedIn or looks anyone up — profile answers come from what you observed yourself.",
            ].map((item) => (
              <li key={item} className="flex gap-2 text-[15px] leading-relaxed text-ink">
                <span className="mt-0.5 shrink-0 font-medium text-[var(--r-high)]" aria-hidden="true">
                  ✕
                </span>
                {item}
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-10">
          <Link
            href="/"
            className="inline-flex rounded-[var(--radius-input)] bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-ink"
          >
            Check a message
          </Link>
        </div>
      </article>

      <SiteFooter />
    </main>
  );
}
