"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Fires an aggregate page-view beacon on each route view.
 * No cookies, no identifiers — the server only keeps daily totals. */
export default function PageBeacon() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    const payload = JSON.stringify({ path: pathname, ref: document.referrer || null });
    try {
      if (!navigator.sendBeacon?.("/api/view", new Blob([payload], { type: "application/json" }))) {
        fetch("/api/view", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      /* analytics must never break the page */
    }
  }, [pathname]);

  return null;
}
