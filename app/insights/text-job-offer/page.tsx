import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "That job offer text you never applied for — ScamScan playbook",
  description:
    "Unsolicited job offer texts and WhatsApp messages: why you're getting them, how the script unfolds, and how to tell a mass scam blast from a real recruiter.",
};

const SIGNS = [
  "You never applied — the text claims they found your \u201Cresume online\u201D or a recruiter \u201Ccolleague\u201D recommended you, with no specifics.",
  "Vague dream terms: $200\u2013$800 a day, 60\u201390 minutes of work, fully remote, no experience needed.",
  "The sender is a personal number or foreign country code, and the first ask is to continue on WhatsApp or Telegram.",
  "No company name — or a famous one (Amazon, Airbnb, TikTok) used with no verifiable details.",
  "Broken time zones and odd hours: messages arrive at 3am, or the \u201CUS recruiter\u201D is online only during Asian business hours.",
  "Immediate urgency: limited slots, respond within 24 hours, start today.",
];

const FAQS = [
  {
    q: "How did they get my number?",
    a: "Data breaches, leaked marketing lists, and bulk number generators. Being texted doesn't mean you were specifically targeted — these go out to thousands of numbers at once, which is why the message never mentions your actual name, skills, or the job you supposedly fit.",
  },
  {
    q: "Could an unsolicited text ever be a real recruiter?",
    a: "Rarely, and a real one survives verification: they'll name the company and role, use a corporate email you can check, agree to a proper interview, and never push you to WhatsApp or ask for money or documents early. If any of those fail, treat it as a scam.",
  },
  {
    q: "What happens if I reply?",
    a: "Replying confirms your number is live, which increases future targeting. The script then moves to WhatsApp, assigns \u201Ctasks\u201D with small early payouts, and eventually demands a deposit to withdraw your growing \u201Cbalance\u201D — the task-scam structure. Best move: don't reply, block, and report the message as junk.",
  },
];

export default function TextJobOfferPlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          That job offer text you never applied for
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          Unsolicited job texts are mass-sent bait: a too-good offer, a friendly
          &ldquo;recruiter&rdquo;, and a fast push to WhatsApp where the real script — tasks,
          balances, deposits — plays out away from spam filters and platform reporting.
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
              <li>Delete and report as junk (in iMessage/Google Messages) without replying.</li>
              <li>If the company sounds real, check its official careers page yourself.</li>
              <li>Warn family members who job-hunt — these texts target everyone, including retirees and students.</li>
            </ul>
          </div>
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
              Don&rsquo;t
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
              <li>Don&rsquo;t reply — even &ldquo;STOP&rdquo; or &ldquo;wrong number&rdquo; confirms your number is live.</li>
              <li>Don&rsquo;t move to WhatsApp or Telegram because a stranger asked.</li>
              <li>Don&rsquo;t share your resume, ID, or bank details with an unverified texter.</li>
            </ul>
          </div>
        </section>

        <PlaybookFaq items={FAQS} />

        <aside
          className="mt-12 rounded-[var(--radius-card)] border border-line bg-surface/95 p-6 sm:p-7"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
            Got one of these texts?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Screenshot it and drop it into ScamScan — the scan reads the image directly and gives
            you an evidence-backed verdict before you decide anything.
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
