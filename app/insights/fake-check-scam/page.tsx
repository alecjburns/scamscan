import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "Fake check & overpayment job scams — ScamScan playbook",
  description:
    "A new 'employer' sent you a check to buy equipment, or overpaid and asked for the difference back? How the fake-check job scam works, the warning signs, and what to do.",
};

const SIGNS = [
  "A new “employer” mails or mobile-deposits a check before you've started — to cover equipment, supplies, or a “sign-on” payment.",
  "You're told to send part of the money on — to a vendor, a “colleague”, or back to them — by wire, Zelle, Cash App, gift cards, or crypto.",
  "The check is for more than expected, followed by an apology and a request to return the “overpayment” quickly.",
  "The check is drawn on a company or bank that has nothing to do with the employer named in the offer.",
  "There's urgency to move the money today, before your bank has had time to discover the check is bad.",
  "The offer came fast, with a chat-only or text-only “interview” and no verifiable company contact.",
];

const FAQS = [
  {
    q: "My bank says the funds are available. Doesn't that mean the check is good?",
    a: "No. Banks often make deposited funds available within days, but a counterfeit check can take much longer to be discovered and returned. When it bounces, the bank reverses the deposit — and you're responsible for any money you already sent on, plus fees.",
  },
  {
    q: "Why would a scammer send me money at all?",
    a: "They don't — they send a piece of paper that looks like money. The check is the bait that makes sending your own real money feel risk-free. Whatever you forward by wire, app transfer, gift card, or crypto is the actual loss, and it's usually hard to reverse.",
  },
  {
    q: "I deposited the check but haven't sent anything. What now?",
    a: "Don't send any money, and tell your bank you believe the check is fraudulent so they can handle it before it bounces. Stop replying to the “employer”, keep the messages, and report it at ReportFraud.ftc.gov and IC3.gov (US) or Action Fraud (UK).",
  },
];

export default function FakeCheckScamPlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          Fake check &amp; overpayment job scams
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          A new &ldquo;employer&rdquo; sends you a check &mdash; for equipment, supplies, or an
          advance &mdash; and asks you to pass some of it on. Your bank makes the funds available,
          so it looks real. Then the check bounces, the deposit is reversed, and the money you sent
          on was your own.
        </p>

        <section className="mt-10 space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
            Warning signs
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
            {SIGNS.map((sign) => (
              <li key={sign}>{sign}</li>
            ))}
          </ul>
        </section>

        <section className="mt-10 grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
              Do
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
              <li>Treat any check that comes with &ldquo;send some of this on&rdquo; as the scam itself.</li>
              <li>
                Ask your bank whether the check has fully cleared &mdash; not just whether funds are
                &ldquo;available&rdquo;.
              </li>
              <li>Verify the role through the company&rsquo;s own careers page or switchboard.</li>
            </ul>
          </div>
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
              Don&rsquo;t
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
              <li>Don&rsquo;t forward, refund, or &ldquo;return the overpayment&rdquo; from a deposited check.</li>
              <li>Don&rsquo;t buy equipment from a vendor the &ldquo;employer&rdquo; picked for you.</li>
              <li>Don&rsquo;t pay by wire, Zelle, gift cards, or crypto for anything job-related.</li>
            </ul>
          </div>
        </section>

        <PlaybookFaq items={FAQS} />

        <aside
          className="mt-12 rounded-[var(--radius-card)] border border-line bg-surface/95 p-6 sm:p-7"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
            Not sure about a message you got?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Paste it into ScamScan for an evidence-backed read before you reply or send anything.
          </p>
          <div className="mt-5">
            <Link
              href="/"
              className="inline-flex rounded-[var(--radius-input)] bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-ink"
            >
              Check an approach
            </Link>
          </div>
        </aside>

        <p className="mt-8 text-sm">
          <Link
            href="/insights"
            className="text-accent-ink underline decoration-line underline-offset-2"
          >
            ← Back to Insights
          </Link>
        </p>
      </article>

      <SiteFooter />
    </main>
  );
}
