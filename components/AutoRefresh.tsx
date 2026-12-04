"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** While something is still cooking in the background, re-check the page every few seconds. */
export default function AutoRefresh({ everyMs = 4000, forMs = 180_000 }: { everyMs?: number; forMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const started = Date.now();
    const t = setInterval(() => {
      if (Date.now() - started > forMs) clearInterval(t);
      else router.refresh();
    }, everyMs);
    return () => clearInterval(t);
  }, [router, everyMs, forMs]);
  return null;
}
