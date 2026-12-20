"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

/** Tells the parent page how tall the embedded form is, so /embed.js can
 * size the iframe with no inner scrollbar. Sends a height number only. */
export default function EmbedBridge() {
  useEffect(() => {
    track("embed_view", { once: true });
    if (window.parent === window) return;
    let last = 0;
    const send = () => {
      const h = Math.ceil(document.documentElement.scrollHeight);
      if (h !== last) {
        last = h;
        window.parent.postMessage({ type: "scamscan:height", height: h }, "*");
      }
    };
    const ro = new ResizeObserver(send);
    ro.observe(document.body);
    send();
    return () => ro.disconnect();
  }, []);
  return null;
}
