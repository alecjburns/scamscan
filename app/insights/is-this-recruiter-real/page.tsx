import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PlaybookFaq from "@/components/PlaybookFaq";

export const metadata: Metadata = {
  title: "Is this recruiter real? How to check — ScamScan playbook",
  description:
    "How to check whether a LinkedIn or email recruiter is real: compare the sender domain to the company's, spot Gmail 'HR' and lookalike domains, verify via the official careers page.",
};

const SIGNS = [
  "The email comes from a free webmail address (Gmail, Outlook, Yahoo) while claiming to be a company's HR or talent team.",
  "The sender's domain doesn't match the company's real website — an extra word (“-careers”, “-hr”), a swapped letter, or a different ending.",
  "The role can't be found on the company's own careers page, reached by typing the company's address yourself.",
  "The LinkedIn profile is new or thin: few connections, no history, a stock-style photo, or a title that doesn't match the people it's connected to.",
  "Within the first few messages you're asked to move to WhatsApp, Telegram, or SMS.",
  "Money, bank details, or ID documents come up before there's been a real interview.",
];

const FAQS = [
  {
    q: "How do I check the sender's domain?",
    a: "Look at the full email address, not just the display name — the part after the @ is the domain. Then find the company's website yourself (search for it, don't click links in the message) and compare. They should match exactly; “acme-careers.com” is not “acme.com”. ScamScan checks domains automatically when you paste a message.",
  },
  {
    q: "The recruiter's LinkedIn profile looks solid. Is that enough?",
    a: "No. Profiles can be invented, copied from real people, or run from a compromised account, and badges and job titles can be faked or borrowed. A good-looking profile is one data point. The stronger check is confirming the person and role through the company's own careers page or published switchboard.",
  },
  {
    q: "Could a real recruiter use Gmail or WhatsApp?",
    a: "Independent agency recruiters sometimes use their own agency domain, and in some regions messaging apps are common for scheduling. But someone claiming to work in a company's HR team should be able to write from that company's domain, stay on LinkedIn or email if you prefer, and hold a proper interview. Pressure to switch is the signal.",
  },
];

export default function IsThisRecruiterRealPlaybook() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">Playbook</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium leading-tight tracking-tight text-ink sm:text-3xl">
          Is this recruiter real? How to check
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          A recruiter&rsquo;s message can borrow a real company&rsquo;s name, logo, and tone. What
          it can&rsquo;t easily fake is a match between the sender and the company&rsquo;s own
          channels. These checks take a few minutes and work for LinkedIn messages and email alike.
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
              <li>Compare the full sender address with the company&rsquo;s real domain, letter by letter.</li>
              <li>
                Find the role on the company&rsquo;s careers page by navigating there yourself, or
                call a published switchboard and ask for the recruiter by name.
              </li>
              <li>Keep the conversation on LinkedIn or corporate email until you&rsquo;ve verified.</li>
            </ul>
          </div>
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
              Don&rsquo;t
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
              <li>Don&rsquo;t verify using links, numbers, or emails supplied in the message itself.</li>
              <li>Don&rsquo;t move to WhatsApp or Telegram just because you&rsquo;re asked to.</li>
              <li>Don&rsquo;t send ID, bank details, or money while the recruiter is still unverified.</li>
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
