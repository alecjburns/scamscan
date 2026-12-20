import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ScanForm from "@/components/ScanForm";
import ScanCounter from "@/components/ScanCounter";
import RegisterServiceWorker from "@/components/RegisterServiceWorker";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] flex-1 px-4 py-8 sm:px-5 sm:py-14">
      <SiteHeader />

      <header className="ss-rise">
        <h1 className="font-[family-name:var(--font-display)] text-[1.45rem] font-medium leading-snug tracking-tight text-ink sm:text-[1.85rem]">
          Got a message that feels off? Check it before you reply.
        </h1>
        <p className="mt-3 max-w-[34rem] text-[15px] leading-relaxed text-muted">
          Job offers and recruiters, landlords, marketplace buyers, delivery texts, &ldquo;Hi
          Mum&rdquo; messages, investment pitches and invoices. Paste it or add a screenshot —
          free, no account.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2 text-[13px] text-ink">
          {["A clear risk verdict", "The red flags behind it", "A reply you can copy", "Where to report it"].map(
            (t) => (
              <li
                key={t}
                className="rounded-[var(--radius-pill)] border border-line bg-surface/80 px-2.5 py-1"
              >
                <span className="mr-1 text-accent" aria-hidden="true">✓</span>
                {t}
              </li>
            )
          )}
        </ul>
        <ScanCounter />
      </header>

      <div className="ss-rise ss-rise-delay-1 mt-6 sm:mt-8">
        <ScanForm />
      </div>

      <RegisterServiceWorker />

      <div className="ss-rise ss-rise-delay-2">
        <SiteFooter />
      </div>
    </main>
  );
}
