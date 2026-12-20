import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ScamScan — check a message before you reply",
    short_name: "ScamScan",
    description:
      "Check a job offer, landlord, marketplace buyer, delivery text or any message that feels off. Share it to ScamScan for an evidence-backed scam check.",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    background_color: "#F7F5F0",
    theme_color: "#0C6B58",
    categories: ["utilities", "security", "productivity"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    // Installed app appears in the phone's share sheet. The service worker
    // (public/sw.js) handles the POST; app/share/route.ts is the fallback.
    share_target: {
      action: "/share",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [{ name: "images", accept: ["image/*"] }],
      },
    },
  } as MetadataRoute.Manifest;
}
