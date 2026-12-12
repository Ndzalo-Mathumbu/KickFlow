"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const PRODUCT_DETAIL_PATH_RE = /^\/shop\/(\d+)(?:-|$)/;

// Silently records canonical Product views when a visitor opens a PDP without modifying PDP page files.
export default function ProductViewTracker() {
  const pathname = usePathname();
  const lastSentRef = useRef({ listingId: null, sentAt: 0 });

  useEffect(() => {
    const match = String(pathname ?? "").match(PRODUCT_DETAIL_PATH_RE);
    if (!match) return;

    const listingId = Number(match[1]);
    if (!Number.isSafeInteger(listingId) || listingId <= 0) return;

    const now = Date.now();
    // Avoid duplicate client requests on strict-mode double effects or rapid re-renders.
    if (
      lastSentRef.current.listingId === listingId &&
      now - lastSentRef.current.sentAt < 60_000
    ) {
      return;
    }
    lastSentRef.current = { listingId, sentAt: now };

    const controller = new AbortController();
    fetch("/api/trending/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId }),
      credentials: "same-origin",
      keepalive: true,
      signal: controller.signal,
    }).catch(() => {
      // View tracking is best-effort and must never disrupt browsing.
    });

    return () => controller.abort();
  }, [pathname]);

  return null;
}
