import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "Parcel redelivery, toll & customs fee texts — ScamScan playbook",
  description:
    "A text says your parcel is held, you owe a small toll, or there’s a customs fee to pay? How delivery and toll smishing works, the warning signs, and what to do if you entered your card.",
};

const INTRO = [
  "“We couldn’t deliver your parcel — pay a small fee to rebook.” “You have an unpaid toll; pay now to avoid a penalty.” “Customs charges are due on your package.” These texts are short, plausible and usually ask for a tiny amount. That’s the point: no one thinks twice about a small fee, and the real target isn’t the fee at all — it’s your card details.",
  "Almost everyone is waiting on a parcel at some point, and many people drive on toll roads or through charging zones, so a message like this will often land on someone it seems to fit. The link leads to a convincing copy of a courier, postal service or toll operator website."
];

const STEPS = [
  "A text or messaging-app message arrives from an unknown number or email address, naming a courier, postal service, toll operator or customs.",
  "It says there’s a problem — a missed delivery, an incomplete address, an unpaid toll or a customs charge — and links to a site to fix it.",
  "The site looks like the real brand and asks for a small payment plus your name, address, date of birth and card details.",
  "Sometimes it then asks for a one-time passcode from your bank — which the scammers use to approve a much larger payment or add your card to their own phone wallet.",
  "Days later, you may get a follow-up call from someone claiming to be your bank’s fraud team, using the details you entered to sound convincing."
];

const SIGNS = [
  "You weren’t expecting a parcel from that courier, or you don’t use that toll road — or you’re not sure.",
  "The link’s web address isn’t the company’s real domain; it uses an odd ending, extra words or a misspelling.",
  "There’s a deadline and a threat: pay within hours or the parcel is returned or a fine applies.",
  "The message comes from a personal mobile number or an email address rather than a short code you recognise.",
  "The site asks for full card details and personal information for a tiny fee.",
  "You’re asked to enter a code your bank has just texted you."
];

const DO = [
  "Check deliveries using the tracking number from the retailer’s own order confirmation, on the courier’s official site or app.",
  "Check tolls or charges by going to the operator’s official website yourself, typed in or from a search you trust.",
  "In the UK, forward the scam text to 7726; most US carriers accept forwarded spam at 7726 (SPAM) too.",
  "Delete the message once you’ve reported it."
];

const DONT = [
  "Don’t tap links in unexpected delivery or toll texts, even to “just look”.",
  "Don’t enter card details to pay a fee you hadn’t heard of until the text arrived.",
  "Don’t share a one-time passcode with any site or caller — read what the bank’s text says the code is for.",
  "Don’t reply to the message; replies confirm your number is active."
];

const AFTER = [
  "Call your bank or card provider straight away, using the number on your card or in its app, and tell them your card details were entered on a scam site. They can cancel the card and look out for payments. In the UK, 159 connects you to many banks’ fraud lines.",
  "Be wary of calls in the following days from anyone claiming to be your bank, the police or the courier — hang up and call back on a number you’ve found yourself. Report the scam to Action Fraud (UK) or ReportFraud.ftc.gov and IC3.gov (US)."
];

const FAQS = [
  {
    "q": "I am waiting for a parcel. How can I tell if the text is real?",
    "a": "Don’t use the text to decide. Open the retailer’s order confirmation, take the tracking number from there, and check it on the courier’s own website or app. If there’s really a problem, it will show there."
  },
  {
    "q": "It was only a small fee. Does it matter?",
    "a": "Yes, because the fee is the cover story. What the site collects — your card number, expiry, security code, address and date of birth — can be used for much larger payments or to make follow-up scam calls more convincing."
  },
  {
    "q": "Why does my bank keep sending a code when I try to pay on the site?",
    "a": "That code may be authorising something other than the small fee, such as adding your card to the scammer’s mobile wallet. Stop, close the site, and contact your bank."
  }
];

export default function DeliveryTollTextScamPlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          {"Parcel redelivery, toll & customs fee texts"}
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
            {"If you’ve entered your details"}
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
            {"Got a delivery or toll text you’re unsure about?"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {"Paste the text, link included, into ScamScan to check the sender and the link before you tap anything."}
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
