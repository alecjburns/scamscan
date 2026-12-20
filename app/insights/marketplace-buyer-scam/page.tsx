import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "Marketplace buyer scams: fake payments, couriers & codes — ScamScan playbook",
  description:
    "Selling on Facebook Marketplace, eBay, Vinted, Gumtree or Craigslist? How fake buyers use overpayments, fake payment emails, “courier” links and verification codes — and how to sell without getting caught.",
};

const INTRO = [
  "You list something for sale and a buyer gets in touch almost immediately. They don’t haggle, they don’t want to see it, and they’re happy to pay more than you asked. There’s just one small step: click a link to “receive” the payment, pay a courier fee they’ll refund, or read back a code that was texted to you. That small step is the scam.",
  "Seller-side scams target people who don’t think of themselves as at risk — after all, you’re the one being paid. The tricks rely on that. Each one turns the money you’re expecting into a reason to give something away: card details, a login, a verification code, or the item itself."
];

const STEPS = [
  "A buyer messages within minutes of your listing going up, often with a new or thinly used profile, and agrees to your price without questions.",
  "They can’t collect in person — they’re away, or buying for a relative — so they’ll arrange a courier or “shipping agent”.",
  "They move you off the platform to text, WhatsApp or email, then say they’ve paid. You get an email or link that looks like PayPal, Zelle, a bank or the marketplace itself.",
  "The “payment” needs one more step: pay a courier or insurance fee, upgrade to a “business account”, enter your card details to receive funds, or refund an overpayment.",
  "Alternatively, they ask you to read back a code sent to your phone to “prove you’re real” — which actually lets them take over an account in your name."
];

const SIGNS = [
  "The buyer insists on leaving the marketplace’s own messaging and payment system.",
  "A payment confirmation arrives by email or text rather than showing in your actual account or app.",
  "You’re asked to pay something — a courier, insurance or “unlock” fee — in order to receive money.",
  "They pay more than the asking price and ask you to send the difference back, or to pay their courier from it.",
  "A link asks for your card number, bank login or one-time passcode to “receive” a payment.",
  "They ask you to read back a verification code you were sent, for any reason.",
  "Their courier will collect, but only after you’ve “confirmed” payment by following their instructions."
];

const DO = [
  "Keep messages and payment inside the platform, and use its own checkout or protection where it exists.",
  "Check whether money has arrived by opening your bank, PayPal or marketplace app yourself — never via a link.",
  "Prefer cash or an instant bank transfer you can see has landed before handing over the item, and meet in a public place.",
  "Report the buyer through the platform so it can act on the account."
];

const DONT = [
  "Don’t pay any fee in order to receive money.",
  "Don’t refund an “overpayment” — real buyers don’t overpay by mistake and ask for the change.",
  "Don’t enter card details, a bank login or a passcode into a link a buyer sent.",
  "Don’t share a verification code with anyone. A code sent to you is for you only."
];

const AFTER = [
  "If you entered card or bank details, call your bank on the number on the back of your card or in its app and tell them — they can block the card and watch for payments. In the UK, 159 connects to many banks. If you sent money, ask about recovery; UK banks have reimbursement rules for many bank-transfer scams.",
  "If you shared a code, change the password on the account it belongs to (WhatsApp, Google, your email or the marketplace) and turn on two-step verification. Then report the buyer to the platform, and the scam to Action Fraud (UK) or ReportFraud.ftc.gov (US). You can forward scam texts to 7726 in the UK and to 7726 (SPAM) with most US carriers."
];

const FAQS = [
  {
    "q": "Why would a buyer want a verification code sent to my phone?",
    "a": "Because the code isn’t about your sale. It’s usually a sign-in or set-up code for an account — a messaging app, an email account, or a phone number service — that they’re trying to register or take over using your number. No genuine buyer needs it."
  },
  {
    "q": "The email says the payment is “pending” until I pay the shipping. Is that how PayPal or Zelle works?",
    "a": "No. Real payment services don’t hold money until the seller pays a fee to the buyer’s courier. Check your account directly in the app; if the money isn’t there, it hasn’t been paid."
  },
  {
    "q": "They sent a cheque for more than the price. Can I just wait for it to clear?",
    "a": "A cheque can appear as available in your account and still be returned as fraudulent days or weeks later. Don’t send any of it back or on. Tell your bank you think it’s fake and decline the sale."
  }
];

export default function MarketplaceBuyerScamPlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          {"Marketplace buyer scams: fake payments, couriers & codes"}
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
            {"If you’ve already clicked, paid or shared a code"}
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
            {"Not sure about a buyer?"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {"Paste their messages or the payment email into ScamScan to check the approach before you click, pay or post anything."}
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
