import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "\u201CBuy your equipment, we'll reimburse you\u201D — the upfront-payment job scam",
  description:
    "A recruiter asked you to pay for a laptop, software, or training before starting? That's the equipment-fee scam. How it works, the fake-check variant, and what to do.",
};

const SIGNS = [
  "You're asked to pay for a laptop, software licence, headset, or \u201Chome office setup\u201D before your first day — with reimbursement promised in your first paycheck.",
  "They send a check to \u201Ccover\u201D the equipment and tell you to buy from their specific vendor — usually by wire, Zelle, or gift card, before the check clears.",
  "The vendor they point you to can't be found anywhere else, or the payment goes to an individual, not a company.",
  "The offer arrived fast — little or no interview — and the equipment request comes right after the \u201Ccongratulations\u201D message.",
  "There's pressure to pay today so your \u201Cstart date isn't pushed back\u201D or your \u201Cslot isn't given away.\u201D",
  "HR-sounding email addresses that don't match the company's real domain.",
];

const FAQS = [
  {
    q: "Is it ever normal for an employer to ask me to pay for equipment upfront?",
    a: "No. Legitimate employers ship equipment to you, have you collect it, or reimburse verified purchases through payroll after you start. A real company never needs your money, gift cards, or crypto before day one.",
  },
  {
    q: "They sent me a check to buy the equipment — isn't that safe?",
    a: "That's the most dangerous variant. The check is counterfeit: your bank shows the funds provisionally, you send real money to the \u201Cvendor\u201D, and days later the check bounces — leaving you liable for the full amount plus fees.",
  },
  {
    q: "I already paid. What should I do?",
    a: "Contact your bank or card issuer immediately and say it may be fraud, keep every message and receipt, stop all contact, and report it at ReportFraud.ftc.gov and IC3.gov (US) or Action Fraud (UK). Speed matters most with wire transfers.",
  },
];

export default function EquipmentFeePlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          &ldquo;Buy your equipment, we&rsquo;ll reimburse you&rdquo;
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          The equipment-fee scam converts a job offer into a payment: you&rsquo;re
          &ldquo;hired&rdquo;, then told to purchase a laptop or software from the
          company&rsquo;s vendor before starting. The vendor is the scammer, the reimbursement
          never comes, and in the fake-check variant you end up owing your own bank money.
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
              <li>Stop the moment any pre-start payment is requested — that request is the scam.</li>
              <li>Verify the role through the company&rsquo;s own careers page or switchboard.</li>
              <li>
                If a check is involved, don&rsquo;t spend against it; ask your bank whether it has
                truly cleared (not just &ldquo;funds available&rdquo;).
              </li>
            </ul>
          </div>
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
              Don&rsquo;t
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
              <li>Don&rsquo;t buy from a vendor the &ldquo;employer&rdquo; chose for you.</li>
              <li>Don&rsquo;t send money by wire, Zelle, gift cards, or crypto for anything job-related.</li>
              <li>Don&rsquo;t treat a deposited check as real money until your bank confirms final clearance.</li>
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
