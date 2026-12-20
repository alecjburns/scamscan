import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "Invoice fraud, changed bank details & CEO fraud — ScamScan playbook",
  description:
    "A supplier’s bank details have “changed”, or the boss needs an urgent payment or gift cards? How invoice redirection and CEO fraud (business email compromise) work, and the checks that stop them.",
};

const INTRO = [
  "An email from a regular supplier says they’ve changed banks and asks you to pay this month’s invoice to a new account. Or a message from the managing director, sent late on a Friday, asks you to make a confidential urgent payment — or to buy gift cards for a client — and not to mention it to anyone yet.",
  "These are forms of business email compromise, also called invoice redirection or mandate fraud, and CEO fraud. They target businesses, charities, schools and individuals paying tradespeople, solicitors or builders. The emails can come from a lookalike address, a spoofed name, or a real account that has been hacked — sometimes in the middle of a genuine conversation, so the timing and details look exactly right."
];

const STEPS = [
  "The scammer studies the target: who approves payments, which suppliers are used, who’s away. Sometimes they’ve been reading a hacked mailbox for weeks.",
  "A message arrives that fits the moment — an invoice that’s due, a property completion, a deal, or the boss travelling.",
  "It asks for one change: pay a new account, pay urgently, or buy gift cards and send the codes.",
  "There’s pressure and secrecy: “I’m in meetings, just email me”, “Keep this confidential until it’s announced”, “The old account is frozen.”",
  "The money goes to an account the scammer controls and is moved on quickly. Often it’s only noticed when the real supplier chases their unpaid invoice."
];

const SIGNS = [
  "A supplier, solicitor or contractor tells you by email that their bank details have changed.",
  "The sender address is slightly different from usual — an extra letter, a different ending, a free webmail account — or the reply-to address doesn’t match.",
  "A senior person asks for an urgent or confidential payment outside the normal approval process.",
  "You’re asked to buy gift cards and send photos or codes.",
  "They can’t take a call right now and want you to reply only by email or text.",
  "The new account name doesn’t match the business, or your bank’s name-check service warns of a mismatch."
];

const DO = [
  "Verify any change of bank details by phoning the supplier on a number you already hold — not one in the email.",
  "Check urgent requests from senior staff by calling them directly or asking in person.",
  "In the UK, pay attention to Confirmation of Payee: if the bank says the name doesn’t match, stop and check.",
  "Have a written rule that payment details are never changed on the strength of an email alone, and that two people sign off new payees.",
  "Use multi-factor authentication on email accounts to make mailbox takeover harder."
];

const DONT = [
  "Don’t use phone numbers, links or attachments in the message that asks for the change.",
  "Don’t let urgency or seniority skip your normal approval steps.",
  "Don’t buy gift cards for anyone at work because of an email or text.",
  "Don’t reply to the suspicious email to ask if it’s genuine — you’ll be talking to the scammer."
];

const AFTER = [
  "Contact your bank immediately and ask them to try to recall the payment; speed matters, because funds are moved on fast. Tell the real supplier or colleague, and your IT provider if a mailbox may have been compromised — change passwords and check for forwarding rules you didn’t set up.",
  "Report it to Action Fraud (UK) or IC3.gov (US), which handles business email compromise reports. For gift cards, contact the card issuer with the codes and receipts straight away. Keep the original emails with their full headers."
];

const FAQS = [
  {
    "q": "The email came from our supplier’s real address. Can it still be fraud?",
    "a": "Yes. If the supplier’s mailbox has been hacked, fraudulent messages come from the genuine address and may even reply within a real thread. That’s why the check has to be a phone call to a number you already have."
  },
  {
    "q": "Why would a CEO ask for gift cards?",
    "a": "A real one almost certainly wouldn’t. Gift card codes are easy to sell and hard to trace, which is why scammers ask for them — usually with a story about client gifts or staff rewards."
  },
  {
    "q": "We’re a small business. Are we really a target?",
    "a": "Yes. Smaller organisations often have fewer checks and one person who both receives invoices and makes payments, which makes a single convincing email more likely to succeed."
  }
];

export default function InvoiceCeoFraudPlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          {"Invoice fraud, changed bank details & CEO fraud"}
        </h1>
        {INTRO.map((para) => (
          <p key={para} className="mt-4 text-[15px] leading-relaxed text-muted">
            {para}
          </p>
        ))}

        <section className="mt-10 space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
            How it usually unfolds
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
            {STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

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
              {DO.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
              Don&rsquo;t
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
              {DONT.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
            {"If a payment has gone to the wrong account"}
          </h2>
          {AFTER.map((para) => (
            <p key={para} className="text-[15px] leading-relaxed text-ink">
              {para}
            </p>
          ))}
        </section>

        <PlaybookFaq items={FAQS} />

        <aside
          className="mt-12 rounded-[var(--radius-card)] border border-line bg-surface/95 p-6 sm:p-7"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
            {"Got a payment request that doesn’t feel right?"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {"Paste the email into ScamScan — with the sender address — to check for lookalike domains and pressure tactics before anyone pays."}
          </p>
          <div className="mt-5">
            <Link
              href="/"
              className="inline-flex rounded-[var(--radius-input)] bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-ink"
            >
              Scan the message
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
