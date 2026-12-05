"use client";

import { Clock } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  getRemainingTimeParts,
  getSaleExpiryTimestamp,
} from "@/app/_lib/sneaker-card-utils";
import { cn } from "@/app/_lib/utils";

/**
 * Real-time countdown for time-limited sneaker promotions.
 *
 * Displays remaining time in a compact "05d:14hr:34m" format.
 * Ticks every second via setInterval and calls onExpire() once
 * when the timer reaches zero so the parent card can flip its
 * pricing and badge back to the non-sale state.
 *
 * Renders nothing when no expiry timestamp is present on the product.
 */
export default function SaleCountdown({
  expiresAt,
  onExpire,
  className,
  showExpiredState = false,
}) {
  // getSaleExpiryTimestamp normalises whatever date format arrives from the DB
  // (Unix seconds, Unix ms, ISO string) into a consistent ms timestamp.
  const expiryMs = useMemo(
    () => getSaleExpiryTimestamp({ saleEndsAt: expiresAt }),
    [expiresAt],
  );

  const [nowMs, setNowMs] = useState(() => Date.now());

  // Ref prevents firing onExpire() more than once per timer lifecycle
  const expiredNotifiedRef = useRef(false);

  const timeParts = useMemo(
    () => getRemainingTimeParts(expiryMs, nowMs),
    [expiryMs, nowMs],
  );

  useEffect(() => {
    // Reset the notification flag whenever the expiry changes (new product data)
    expiredNotifiedRef.current = false;
    if (!expiryMs) return undefined;

    // Helper that updates nowMs and returns true once the timer is done
    const syncTick = () => {
      const nextNow = Date.now();
      setNowMs(nextNow);

      const nextParts = getRemainingTimeParts(expiryMs, nextNow);
      if (nextParts.isExpired) {
        if (!expiredNotifiedRef.current) {
          expiredNotifiedRef.current = true;
          onExpire?.();
        }
        return true; // signal to clearInterval
      }
      return false;
    };

    // Fire immediately so the display does not lag by one second on mount
    const initId = setTimeout(syncTick, 0);

    // Tick every second; self-cancels once expired
    const intervalId = setInterval(() => {
      if (syncTick()) clearInterval(intervalId);
    }, 1000);

    return () => {
      clearTimeout(initId);
      clearInterval(intervalId);
    };
  }, [expiryMs, onExpire]);

  if (!expiryMs) return null;

  // --- Expired state ---
  if (timeParts.isExpired) {
    if (!showExpiredState) return null;

    return (
      <div
        data-slot="sale-countdown"
        data-expired="true"
        className={cn(
          "flex items-center justify-between gap-2 border-b border-(--color-border) bg-(--color-surface-secondary) px-4 py-2 text-[11px] font-medium tracking-[0.06em] uppercase text-(--color-text-muted)",
          className,
        )}
      >
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Offer Ended</span>
        </span>
        <span className="font-mono tabular-nums" suppressHydrationWarning>
          00d:00hr:00m
        </span>
      </div>
    );
  }

  // --- Active countdown ---
  // Format: "05d:14hr:34m" — days always shown, seconds omitted for compactness.
  // Seconds are still tracked internally so the minute digit flips at the right moment.
  const compactLabel = `${timeParts.days}d:${timeParts.hours}hr:${timeParts.minutes}m`;

  // ISO 8601 duration string for the <time> element machine-readable dateTime attr
  const isoDuration = `P${Number(timeParts.days)}DT${Number(timeParts.hours)}H${Number(timeParts.minutes)}M${Number(timeParts.seconds)}S`;

  return (
    <div
      data-slot="sale-countdown"
      data-expired="false"
      aria-live="off"
      className={cn(
        "flex items-center justify-between gap-2 border-b border-(--color-border) bg-(--color-brand-subtle)/35 px-4 py-2 text-[11px] font-medium text-(--color-text-secondary)",
        className,
      )}
    >
      <span className="inline-flex items-center gap-1.5 tracking-[0.08em] uppercase text-(--color-text-muted)">
        <Clock
          className="size-3.5 shrink-0 text-(--color-brand-hover)"
          aria-hidden="true"
        />
        <span>Ends in</span>
      </span>

      {/* suppressHydrationWarning prevents a React mismatch warning because
          the server renders an initial timestamp that differs from the client first paint. */}
      <time
        dateTime={isoDuration}
        suppressHydrationWarning
        className="font-mono text-xs font-semibold tracking-wider text-(--color-text-primary) tabular-nums"
      >
        {compactLabel}
      </time>
    </div>
  );
}
