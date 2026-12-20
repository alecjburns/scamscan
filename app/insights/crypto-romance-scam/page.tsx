import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "Crypto romance & investment scams (“pig butchering”) — ScamScan playbook",
  description:
    "A new online friend or match is helping you invest in crypto, and the profits look real — until withdrawal needs a fee or tax? How romance-investment scams work, the warning signs, and what to do.",
};

const INTRO = [
  "It might start with a wrong-number text, a dating match or a friendly message on social media. Over days or weeks, the conversation becomes warm and regular. Your new contact seems successful, and eventually mentions — almost in passing — that they make good money trading crypto, gold or currencies. They offer to show you how.",
  "This is sometimes called “pig butchering”: trust is built slowly before the money is taken. The investment platform or app they introduce you to is fake. Its dashboard shows impressive profits, and small early withdrawals may even work. But when you try to take out a larger amount, there’s a fee, a tax, a “verification deposit” — and then another."
];

const STEPS = [
  "First contact looks accidental or casual: a mistaken text (“Is this Anna?”), a dating app, LinkedIn, or a social media message.",
  "The relationship builds over time with daily chats, photos and personal stories. They often avoid video calls, or keep them very short.",
  "They mention their success investing and offer to teach you, sending you to a specific website or app — not a well-known exchange.",
  "You start small. The balance grows fast, and a small withdrawal may succeed to build confidence. You’re encouraged to invest more, sometimes by borrowing.",
  "When you try to withdraw properly, you’re told to pay a tax, fee or deposit first. Each payment brings a new reason. Eventually the account is frozen, the contact disappears — or a “recovery service” contacts you offering to get the money back for a fee."
];

const SIGNS = [
  "Someone you’ve only met online steers the conversation to investing, however gently.",
  "They recommend a particular trading platform or app you hadn’t heard of, or send you a link to download it.",
  "Returns look unusually high and steady, and the platform’s “customer service” is only via chat.",
  "You’re asked to pay to withdraw your own money — a tax, fee, unlock deposit or anti-money-laundering check.",
  "They won’t meet in person or do a proper video call, or there’s always a reason it can’t happen yet.",
  "They want you to keep the investing secret from family or your bank, or coach you on what to tell the bank.",
  "After a loss, someone offers to recover your money for an upfront fee."
];

const DO = [
  "Check whether the platform is authorised: on the FCA Register and FCA Warning List (UK), or with the SEC, FINRA BrokerCheck or your state regulator (US).",
  "Talk to someone you trust offline before investing more — scams rely on isolation.",
  "Reverse-image search their profile photos.",
  "Stop sending money as soon as a withdrawal needs a payment first."
];

const DONT = [
  "Don’t invest through a platform or app that an online contact introduced you to.",
  "Don’t pay fees or taxes to unlock a withdrawal; real platforms deduct fees from the balance.",
  "Don’t borrow money or take out loans to invest on someone’s advice.",
  "Don’t pay a “recovery” service that contacts you after a loss — this is often the same scam again."
];

const AFTER = [
  "Stop sending money, even if you’re told it’s the last fee. Contact your bank or card provider and any genuine exchange you used to send the funds, and tell them it was a scam; they may be able to flag or freeze transfers. Keep every message, transaction ID and wallet address.",
  "Report it to Action Fraud (UK) or IC3.gov and ReportFraud.ftc.gov (US), and to the dating or social platform. Expect follow-up approaches offering to recover your money — genuine police and regulators don’t charge to help you. It’s also worth talking to someone; these scams are designed to be convincing, and losing money this way is not a sign of foolishness."
];

const FAQS = [
  {
    "q": "I withdrew a small amount successfully. Doesn’t that mean the platform is real?",
    "a": "No. Letting an early, small withdrawal through is a common tactic to build trust before you invest more. The balance on a fake platform is just a number on a screen they control."
  },
  {
    "q": "They’ve never asked me for money directly. Can it still be a scam?",
    "a": "Yes. In this pattern the contact rarely asks for money for themselves. They guide you to “invest” in a platform they control, so it feels like your own decision."
  },
  {
    "q": "The platform says I owe tax before I can withdraw. Is that normal?",
    "a": "No legitimate platform requires you to pay tax to them before releasing your money. Tax is dealt with through your own tax authority, and genuine fees are taken from the balance."
  }
];

export default function CryptoRomanceScamPlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          {"Crypto romance & investment scams"}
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
            {"If you’ve already invested"}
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
            {"Being steered towards an investment?"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {"Paste the conversation or the platform’s messages into ScamScan for an evidence-backed read before you send or invest anything more."}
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
