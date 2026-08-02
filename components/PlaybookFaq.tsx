export type FaqItem = { q: string; a: string };

/** Visible FAQ section + matching FAQPage structured data. Rendering both
 * from one list keeps the JSON-LD honest (Google requires parity). */
export default function PlaybookFaq({ items }: { items: FaqItem[] }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <section className="mt-10 space-y-5">
      <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-ink">
        Common questions
      </h2>
      {items.map((f) => (
        <div key={f.q}>
          <h3 className="text-[15px] font-medium text-ink">{f.q}</h3>
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{f.a}</p>
        </div>
      ))}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </section>
  );
}
