"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/track";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Registers the service worker and offers "Add ScamScan to your phone":
 * a real install button where the browser supports it (Android / desktop
 * Chrome and Edge), or short instructions on iPhone/iPad. */
export default function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const wasDismissed = (() => {
      try {
        return localStorage.getItem("ss-install-dismissed") === "1";
      } catch {
        return false;
      }
    })();
    // Reading browser-only state once on mount.
    /* eslint-disable react-hooks/set-state-in-effect */
    setInstalled(standalone);
    setIos(isIos && !standalone);
    setDismissed(wasDismissed);
    /* eslint-enable react-hooks/set-state-in-effect */

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      track("installed");
      setInstalled(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || dismissed || (!deferred && !ios)) return null;

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem("ss-install-dismissed", "1");
    } catch {
      /* private mode */
    }
  }

  async function install() {
    if (!deferred) return;
    track("install_prompt");
    await deferred.prompt();
    await deferred.userChoice.catch(() => null);
    setDeferred(null);
  }

  return (
    <aside className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface/90 px-4 py-4 text-sm leading-relaxed">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium text-ink">Add ScamScan to your phone</p>
          {ios ? (
            <p className="mt-1 text-muted">
              Tap the Share button <span aria-hidden="true">⬆︎</span> in Safari, then{" "}
              <span className="font-medium text-ink">Add to Home Screen</span>. Next time a
              message feels off, copy it and tap <span className="font-medium text-ink">Paste from clipboard</span>.
            </p>
          ) : (
            <p className="mt-1 text-muted">
              Install it and ScamScan appears in your share menu — share a suspicious message or
              screenshot from WhatsApp, Messages, Gmail or LinkedIn straight into a check.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="text-muted transition-colors hover:text-ink"
        >
          ✕
        </button>
      </div>
      {!ios && (
        <button
          type="button"
          onClick={install}
          className="mt-3 min-h-10 rounded-[var(--radius-input)] bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-ink"
        >
          Install ScamScan
        </button>
      )}
    </aside>
  );
}
