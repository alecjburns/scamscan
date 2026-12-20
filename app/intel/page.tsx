import type { Metadata } from "next";
import IntelView from "@/components/IntelView";

export const metadata: Metadata = {
  title: "Scam intelligence (private)",
  robots: { index: false, follow: false },
};

export default function IntelPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-display text-2xl text-ink">Scam intelligence</h1>
      <p className="mt-1 text-sm text-ink/60">
        Private. Patterns from risky scans, plus details people chose to share. Shared details are
        user-reported and unverified — scammers often use stolen names and real companies.
      </p>
      <IntelView />
    </main>
  );
}
