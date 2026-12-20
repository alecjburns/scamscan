"use client";
import type { FunnelEvent } from "./usage";

const sentOnce = new Set<string>();

/** Fire-and-forget funnel beacon. `once` events count at most once per page load. */
export function track(e: FunnelEvent, opts: { once?: boolean } = {}) {
  if (typeof window === "undefined") return;
  if (opts.once) {
    if (sentOnce.has(e)) return;
    sentOnce.add(e);
  }
  const body = JSON.stringify({ e });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/event", new Blob([body], { type: "application/json" }));
      return;
    }
  } catch { /* fall through */ }
  fetch("/api/event", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
}
