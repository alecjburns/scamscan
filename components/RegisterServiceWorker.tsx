"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

/** Registers the service worker so the site keeps working as an installed
 * app (and in the phone's share menu) for anyone who adds it from their
 * browser menu. Shows nothing. */
export default function RegisterServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
    const onInstalled = () => track("installed");
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);
  return null;
}
