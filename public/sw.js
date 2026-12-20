// ScamScan service worker. It does two small things:
// 1. makes the site installable as a phone/desktop app;
// 2. receives "Share to ScamScan" from other apps (text and screenshots).
// It never caches pages or scan results.
const INBOX = "scamscan-share-inbox";
const MAX_FILES = 3;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.origin !== self.location.origin || url.pathname !== "/share") return;
  event.respondWith(
    (async () => {
      const qs = new URLSearchParams();
      try {
        const form = await event.request.formData();
        for (const key of ["title", "text", "url"]) {
          const v = form.get(key);
          if (typeof v === "string" && v.trim()) qs.set(key, v.slice(0, 6000));
        }
        const files = form
          .getAll("images")
          .filter((f) => f && typeof f !== "string" && String(f.type).startsWith("image/"))
          .slice(0, MAX_FILES);
        const cache = await caches.open(INBOX);
        for (const k of await cache.keys()) await cache.delete(k);
        let i = 0;
        for (const f of files) {
          await cache.put(
            new Request(`/__share-inbox/${Date.now()}-${i++}`),
            new Response(f, { headers: { "Content-Type": f.type || "image/jpeg" } })
          );
        }
        if (files.length) qs.set("shared", "1");
      } catch (_) {
        /* fall through to an empty form */
      }
      const q = qs.toString();
      return Response.redirect(new URL(q ? `/?${q}` : "/", self.location.origin).href, 303);
    })()
  );
});
