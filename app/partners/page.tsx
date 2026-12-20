import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Add ScamScan to your site — ScamScan",
  description:
    "Free scam checker for careers services, job boards, libraries and community sites. Paste two lines of code to let your users check suspicious messages.",
};

const SNIPPET = `<div data-scamscan></div>
<script src="https://getscamscan.com/embed.js" async></script>`;

const IFRAME = `<iframe src="https://getscamscan.com/embed"
  title="ScamScan — check a suspicious message"
  style="width:100%;height:900px;border:0"
  allow="clipboard-read; clipboard-write"></iframe>`;

export default function PartnersPage() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />
      <article className="ss-rise">
        <p className="text-sm font-medium tracking-wide text-accent-ink">For organisations</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[1.85rem] font-medium tracking-tight text-ink sm:text-3xl">
          Put a scam checker on your own site
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          University careers services, job boards, libraries, housing advice services and
          community groups can add ScamScan to their own pages for free. Your users paste a
          message they&rsquo;re unsure about and get the same check as on getscamscan.com: a risk
          verdict, the red flags behind it, a reply they can copy and where to report it.
        </p>

        <h2 className="mt-8 font-[family-name:var(--font-display)] text-lg font-medium text-ink">
          Add it in two lines
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          Paste this where you want the checker to appear. It sizes itself to fit.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-[var(--radius-input)] border border-line bg-surface p-3 text-[13px] leading-relaxed text-ink">
          {SNIPPET}
        </pre>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          If your site doesn&rsquo;t allow scripts (some content systems don&rsquo;t), use a plain
          iframe instead:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-[var(--radius-input)] border border-line bg-surface p-3 text-[13px] leading-relaxed text-ink">
          {IFRAME}
        </pre>

        <h2 className="mt-8 font-[family-name:var(--font-display)] text-lg font-medium text-ink">
          What your users get, and what they don&rsquo;t
        </h2>
        <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-ink">
          <li>• Nothing they paste is stored, and no account or sign-up is needed.</li>
          <li>• No ads, tracking cookies or third-party scripts inside the checker.</li>
          <li>
            • It assesses the message, never the person, and never tells anyone something is
            definitely safe.
          </li>
          <li>
            • Fair-use limits apply per visitor and across the service, so the checker stays
            available for everyone.
          </li>
        </ul>

        <h2 className="mt-8 font-[family-name:var(--font-display)] text-lg font-medium text-ink">
          Larger volumes or a custom version
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          If you expect a lot of use, want your own branding, or want to talk about an API,{" "}
          <a href="/contact" className="text-accent-ink underline decoration-line underline-offset-2">
            get in touch
          </a>
          .
        </p>
      </article>
      <SiteFooter />
    </main>
  );
}
