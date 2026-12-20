import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "Fake landlord & holding-deposit rental scams — ScamScan playbook",
  description:
    "A “landlord” wants a holding deposit before you’ve seen the flat or house? How fake rental listings work, the warning signs, and how to check a let is real before you pay.",
};

const INTRO = [
  "You find a flat or house that looks right — good area, fair rent, nice photos. The “landlord” replies quickly and warmly, but they can’t show you round. They’re abroad, or working away, or there’s lots of interest, so they ask for a holding deposit or the first month’s rent to “secure” it before a viewing. Once that money is sent, the replies stop, and the property was never theirs to let.",
  "Rental scams work because renting is competitive and stressful. Good places do go quickly, so pressure to commit feels normal. The scam uses that pressure to get you to pay before you’ve done the one check that defeats it: standing inside the property with someone who can prove they have the right to let it."
];

const STEPS = [
  "A listing appears on a property portal, social media group or classified site — often copied from a real sale or rental listing, with the rent set a little below the local going rate.",
  "You message and get a fast, friendly reply, frequently moving the conversation to email, WhatsApp or text.",
  "There’s a reason you can’t view: the owner is overseas, working offshore, a missionary, in the military, or “too many people are interested” to arrange viewings.",
  "You’re asked to pay a holding deposit, first month’s rent, or a full deposit by bank transfer, money-transfer service, crypto or gift card — sometimes via a fake “agent” or “escrow” site — with keys promised by post or courier.",
  "After payment there are new fees (an “insurance” charge, a refundable “key deposit”), and then silence."
];

const SIGNS = [
  "You’re asked to pay anything before you’ve viewed the property in person, or seen it on a live video call where the person walks you through it.",
  "The landlord can’t meet you and has a story about why — abroad, working away, a family emergency.",
  "The rent is noticeably cheaper than similar places nearby, and the photos look professional or appear on other listings.",
  "Payment is wanted by bank transfer to a personal account, a money-transfer service, crypto or gift cards rather than through a known letting agent.",
  "They ask for copies of your passport, payslips or bank statements before you’ve met or seen a tenancy agreement.",
  "You’re rushed: “Several people are ready to pay today — send the deposit now to hold it.”",
  "An “agent” or “escrow” website you’ve never heard of is supposed to hold the money until you get the keys."
];

const DO = [
  "View the property in person — or have someone you trust do it — before paying anything.",
  "Reverse-image search the photos and search the address to see if the same place is listed elsewhere, for sale or under a different name.",
  "Ask to see proof the person can let it: in the UK you can buy the title register from HM Land Registry for a small fee; in the US many county property records are free online.",
  "If an agent is involved, check they’re a member of a redress scheme (UK) or licensed in the state (US), using the scheme’s or regulator’s own site.",
  "Get a written tenancy agreement and, in the UK, confirm your deposit will be protected in a government-approved scheme."
];

const DONT = [
  "Don’t send a holding deposit, rent or “key fee” for a property you haven’t seen.",
  "Don’t pay by money-transfer service, crypto or gift card — legitimate landlords and agents don’t need them.",
  "Don’t send ID documents to someone you haven’t met and can’t verify.",
  "Don’t trust an escrow or agent website just because a link was sent to you; look it up independently."
];

const AFTER = [
  "Contact your bank or card provider straight away and say you’ve been scammed — the sooner they know, the better the chance of stopping or recovering a payment. In the UK, calling 159 connects you to many banks’ fraud lines. UK banks also have reimbursement rules for many bank-transfer scams, so it’s worth asking.",
  "Keep the listing, screenshots and messages, and report the listing to the site that hosted it. Report the scam to Action Fraud (England, Wales and Northern Ireland), Police Scotland on 101, or in the US to ReportFraud.ftc.gov and IC3.gov. If you sent ID, watch for misuse and consider extra protection with a credit reference agency."
];

const FAQS = [
  {
    "q": "Is a holding deposit itself a sign of a scam?",
    "a": "Not on its own. Real agents and landlords often take one — in England, holding deposits are capped at one week’s rent. The warning sign is being asked for it before you’ve viewed the property or seen proof the person has the right to let it."
  },
  {
    "q": "They offered a video tour. Is that enough?",
    "a": "A pre-recorded video proves very little — it can be copied from another listing. A live call where they walk through the property and show something you choose (the view from a window, the street sign outside) is better, but an in-person viewing is still the strongest check before paying."
  },
  {
    "q": "The landlord sent a copy of their passport. Doesn’t that prove they’re real?",
    "a": "No. Stolen or edited ID images are easy to obtain and are often sent precisely to build trust. What matters is whether the person can show they have the right to let that specific property, and whether you’ve seen it."
  }
];

export default function RentalDepositScamPlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          {"Fake landlord & holding-deposit rental scams"}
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
            {"If you’ve already paid"}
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
            {"Got a reply from a landlord that feels off?"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {"Paste the listing or their messages into ScamScan for an evidence-backed read on the approach before you send a deposit."}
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
