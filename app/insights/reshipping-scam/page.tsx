import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "Reshipping & 'payment processing' job scams — ScamScan playbook",
  description:
    "Is a reshipping, 'quality control inspector', or 'payment processing agent' job legit? How package-forwarding and money-mule job scams work, warning signs, and what to do.",
};

const SIGNS = [
  "The job is receiving packages at your home, “inspecting” or relabeling them, and sending them on to new addresses — often overseas.",
  "Titles like “quality control inspector”, “logistics coordinator”, or “shipping manager”, with no real workplace, team, or interview.",
  "A “payment processing” or “financial agent” role where money lands in your bank account and you forward it on, keeping a percentage.",
  "You're asked to open new bank, payment-app, or crypto accounts in your own name for the job.",
  "Prepaid shipping labels arrive by email, and the packages hold electronics or goods addressed to names that aren't yours.",
  "Pay is promised “after your first month”, so the work keeps going while nothing is actually paid.",
];

const FAQS = [
  {
    q: "Is a reshipping job ever legit?",
    a: "Real logistics work happens at warehouses and depots, not by forwarding parcels from your living room. In the reshipping pattern the goods are typically bought with stolen card details, and your address is used to hide where they end up. The promised pay usually never arrives.",
  },
  {
    q: "What's a “payment processing agent” actually doing?",
    a: "Moving money for someone else through your own accounts is the pattern of a money mule. The incoming funds are often proceeds of other scams, and the account holder — you — is the person banks and investigators can see. That can lead to frozen accounts and serious legal trouble even if you didn't know.",
  },
  {
    q: "I've already forwarded packages or money. What should I do?",
    a: "Stop immediately, don't send anything else on, and keep every message, label, and receipt. Contact your bank and explain what happened, then report it at ReportFraud.ftc.gov and IC3.gov (US) or Action Fraud (UK). Coming forward early is far better than waiting.",
  },
];

export default function ReshippingScamPlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          Reshipping &amp; &ldquo;payment processing&rdquo; job scams
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          These jobs look easy and remote: receive parcels and send them on, or let payments pass
          through your account. The goods or money usually come from fraud, and you become the
          visible link in the chain &mdash; often unpaid, and exposed to bank and legal fallout.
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
              <li>Stop as soon as the job means forwarding packages or money for someone else.</li>
              <li>Verify the company independently, through its own website or switchboard.</li>
              <li>
                Tell your bank if money has passed through your account, and report it to IC3.gov /
                ReportFraud.ftc.gov (US) or Action Fraud (UK).
              </li>
            </ul>
          </div>
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
              Don&rsquo;t
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
              <li>Don&rsquo;t receive or reship parcels addressed to other people.</li>
              <li>Don&rsquo;t let your bank account, payment app, or crypto wallet be used to move others&rsquo; money.</li>
              <li>Don&rsquo;t open new accounts in your name because a &ldquo;job&rdquo; asked you to.</li>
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
