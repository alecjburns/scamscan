import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "“Hi Mum, this is my new number” text scams — ScamScan playbook",
  description:
    "A message from your child or relative on a new number, then an urgent request to pay a bill? How the “Hi Mum” / “Hi Dad” impersonation scam works and how to check it’s really them.",
};

const INTRO = [
  "“Hi Mum, I’ve dropped my phone down the toilet — this is my new number, save it.” A few messages later comes the ask: a bill they need to pay today, but their banking app won’t work on the new phone. Could you pay it for them? They’ll pay you back tomorrow.",
  "This scam, often called “Hi Mum” or “Hi Dad”, impersonates a family member — usually a son or daughter, sometimes a grandchild, sibling or friend. It works because it doesn’t need to know anything about you. The sender writes to lots of numbers and waits for someone to reply with a name. The rest of the conversation is built on what you tell them."
];

const STEPS = [
  "A text or WhatsApp message arrives from an unknown number: “Hi Mum” or “Hi Dad”, with a reason for the new number — lost, broken or stolen phone.",
  "They ask you to delete the old number and save this one. This quietly stops you from checking with the real person.",
  "Chat continues for a little while to feel normal, often picking up any name or detail you mention.",
  "Then a problem: an urgent bill, rent, or a payment for a new phone, and a reason they can’t pay it themselves right now.",
  "You’re given bank details — often in someone else’s name, explained as a friend, landlord or company — and asked to pay quickly. If you pay, there’s often a second, bigger request."
];

const SIGNS = [
  "A message from a number you don’t know, saying it’s a family member who has a new phone.",
  "It doesn’t use their name, or yours, until you do — “Hi Mum” could be anyone’s mum.",
  "They can’t talk on the phone: the microphone is broken, they’re at work, or they’ll “call later”.",
  "They ask you to delete or stop using the old number.",
  "Within a short time there’s an urgent request for money, often to an account in another person’s name.",
  "The tone or spelling doesn’t quite sound like them, or they avoid questions only they could answer."
];

const DO = [
  "Call or message the old number you already have for them — even if they say it’s lost — or call them via another family member.",
  "Ask for a voice call or video call before doing anything with money.",
  "Ask a question only they would know the answer to, or agree a family code word to use in emergencies.",
  "Tell other relatives about the attempt — the same sender often tries several family members."
];

const DONT = [
  "Don’t pay anyone just because they say they’re family; confirm through a number you already trust.",
  "Don’t delete the old number because a new one told you to.",
  "Don’t send money to an account in someone else’s name on the say-so of a text.",
  "Don’t share codes texted to you — they can be used to take over your own messaging app."
];

const AFTER = [
  "Call your bank immediately using the number on your card or in its app and tell them you’ve been scammed by someone impersonating a relative. The sooner they’re told, the better the chance of stopping or recovering the payment. In the UK, 159 connects you to many banks’ fraud lines, and UK banks have reimbursement rules for many bank-transfer scams.",
  "Report the number in WhatsApp or your messages app, forward a scam text to 7726 (UK and most US carriers), and report to Action Fraud (UK) or ReportFraud.ftc.gov (US). Feeling embarrassed is normal; these messages are written to work on caring people."
];

const FAQS = [
  {
    "q": "How did they know I have children?",
    "a": "Usually they didn’t. The same message is sent to many numbers, and the ones that get a reply are followed up. Anything they say afterwards — a name, a detail — tends to come from what you’ve told them in the chat."
  },
  {
    "q": "They sent a voice note that sounded like my daughter. Doesn’t that prove it’s her?",
    "a": "Not on its own. Voices can be imitated, including with AI tools, from short clips posted online. Hang up or stop replying and call the number you already have for her. A real child in a real fix will understand you checking."
  },
  {
    "q": "What’s a family code word?",
    "a": "A word or phrase agreed in person that anyone in the family can ask for if a request for money or help seems unusual. Someone who has only seen your messages or social media won’t know it."
  }
];

export default function HiMumTextScamPlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          {"“Hi Mum, this is my new number” text scams"}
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
            {"If you’ve already sent money"}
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
            {"Not sure a message is really from family?"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {"Paste it into ScamScan for a read on the approach — then confirm with them on a number you already have before you pay."}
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
