import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ScamScan — check a recruiter or job offer",
    short_name: "ScamScan",
    description:
      "Paste a recruiter message or share a screenshot and get an evidence-backed scam risk check.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F5F0",
    theme_color: "#0C6B58",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
    // Installed-app share target: share a suspicious message straight from
    // WhatsApp/SMS/LinkedIn into ScamScan (ScanForm reads text/title/url).
    share_target: {
      action: "/",
      method: "GET",
      params: {
        title: "title",
        text: "text",
        url: "url",
      },
    },
  } as MetadataRoute.Manifest;
}
