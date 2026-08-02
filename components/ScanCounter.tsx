"use client";

import { useEffect, useState } from "react";

/** "N checks run" trust line — renders nothing until the count loads,
 * and nothing at all if the counter is unavailable. */
export default function ScanCounter() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/count", { signal: AbortSignal.timeout(5000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { count?: number | null } | null) => {
        if (typeof d?.count === "number" && d.count > 0) setCount(d.count);
      })
      .catch(() => {});
  }, []);

  if (count === null) return null;

  return (
    <p className="mt-3 flex items-center gap-2 text-sm text-muted">
      <span
        className="inline-block h-1.5 w-1.5 rounded-full bg-accent"
        aria-hidden="true"
      />
      {count.toLocaleString("en-US")} checks run so far
    </p>
  );
}
