import type { Metadata } from "next";
import ScanForm from "@/components/ScanForm";
import EmbedBridge from "@/components/EmbedBridge";

export const metadata: Metadata = {
  title: "ScamScan — check a message",
  robots: { index: false, follow: false },
};

/** Frameable scan form for partner sites (careers services, job boards,
 * libraries). See /partners for the snippet. */
export default function EmbedPage() {
  return (
    <main className="mx-auto w-full max-w-[var(--maxw)] px-3 py-3 sm:px-4">
      <ScanForm />
      <p className="mt-3 text-center text-xs text-muted">
        Powered by{" "}
        <a
          href="https://getscamscan.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-ink underline decoration-line underline-offset-2"
        >
          ScamScan
        </a>{" "}
        · nothing you paste is stored ·{" "}
        <a
          href="https://getscamscan.com/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-line underline-offset-2"
        >
          Privacy
        </a>
      </p>
      <EmbedBridge />
    </main>
  );
}
