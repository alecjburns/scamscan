import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import PageBeacon from "@/components/PageBeacon";
import "./globals.css";

// Bundled (see app/fonts/OFL.txt) so builds never depend on Google Fonts.
const spaceGrotesk = localFont({
  src: "./fonts/space-grotesk-latin.woff2",
  variable: "--font-space-grotesk",
  weight: "400 600",
});

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
});

export const viewport: Viewport = {
  themeColor: "#F7F5F0",
};

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const title = "ScamScan — Check a suspicious message before you reply";
const description =
  "Free scam checker for job offers and recruiters, landlords, marketplace buyers, delivery texts, \u201cHi Mum\u201d messages, investment pitches and invoices. Paste it or share a screenshot. Your message isn\u2019t saved.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  keywords: [
    "job scam checker", "recruitment scam", "fake recruiter", "LinkedIn scam",
    "job offer scam", "task scam", "hiring fraud check", "is this a scam",
    "rental scam", "marketplace scam", "delivery text scam", "hi mum scam",
    "crypto romance scam", "invoice fraud",
  ],
  appleWebApp: { capable: true, title: "ScamScan", statusBarStyle: "default" },
  openGraph: {
    title,
    description,
    siteName: "ScamScan",
    type: "website",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
  // Google Search Console ownership check (the HTML-tag method's content value).
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <PageBeacon />
      </body>
    </html>
  );
}
