"use client";

import gsap from "gsap";
import { Clock } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  getRemainingTimeParts,
  getSaleExpiryTimestamp,
} from "@/app/_lib/sneaker-card-utils";
import { cn } from "@/app/_lib/utils";

const getDisplayKey = (parts) =>
  `${parts.isExpired ? "1" : "0"}|${parts.days}|${parts.hours}|${parts.minutes}`;

/**
 * Real-time countdown pill for time-limited sneaker promotions.
 *
 * Default state: compact dark glass pill showing the clock icon.
 * On hover / focus: smoothly expands horizontally via GSAP to reveal
 * clean tabular numerals (e.g. "19d : 19h : 47m"), matching the interactive
 * feel of SaleBadge and Bookmark.
 *
 * Every minute (when the displayed minute ticks down), the clock icon runs
 * a subtle GPU-accelerated shake animation to convey gentle urgency.
 */
export default function SaleCountdown({
  expiresAt,
  onExpire,
  className,
  showExpiredState = false,
}) {
  const expiryMs = useMemo(
    () => getSaleExpiryTimestamp({ saleEndsAt: expiresAt }),
    [expiresAt],
  );

  const [timeParts, setTimeParts] = useState(() =>
    getRemainingTimeParts(expiryMs, Date.now()),
  );

  const pillRef = useRef(null);
  const labelRef = useRef(null);
  const iconRef = useRef(null);
  const revealTweenRef = useRef(null);
  const shakeTweenRef = useRef(null);
  const isExpandedRef = useRef(false);
  const expiredNotifiedRef = useRef(false);
  const currentMinuteKey = getDisplayKey(timeParts);
  const displayKeyRef = useRef(currentMinuteKey);
  const lastShakenKeyRef = useRef(currentMinuteKey);

  useEffect(() => {
    expiredNotifiedRef.current = false;
    if (!expiryMs) return undefined;

    const syncTick = () => {
      const nextParts = getRemainingTimeParts(expiryMs, Date.now());
      const nextKey = getDisplayKey(nextParts);

      if (nextKey !== displayKeyRef.current) {
        displayKeyRef.current = nextKey;
        setTimeParts(nextParts);
      }

      if (nextParts.isExpired) {
        if (!expiredNotifiedRef.current) {
          expiredNotifiedRef.current = true;
          onExpire?.();
        }
        return true;
      }

      return false;
    };

    const initId = setTimeout(syncTick, 0);
    const intervalId = setInterval(() => {
      if (syncTick()) clearInterval(intervalId);
    }, 1000);

    return () => {
      clearTimeout(initId);
      clearInterval(intervalId);
    };
  }, [expiryMs, onExpire]);

  const isVisible = Boolean(expiryMs) && (!timeParts.isExpired || showExpiredState);
  const compactLabel = timeParts.isExpired
    ? "Offer Ended"
    : `${timeParts.days}d : ${timeParts.hours}h : ${timeParts.minutes}m`;

  // Smooth horizontal reveal on hover / keyboard focus (matching SaleBadge & Bookmark).
  useEffect(() => {
    if (!isVisible) return undefined;
    const pillEl = pillRef.current;
    const labelEl = labelRef.current;
    if (!pillEl || !labelEl) return undefined;

    isExpandedRef.current = false;
    gsap.set(labelEl, {
      width: 0,
      opacity: 0,
      marginLeft: 0,
      overflow: "hidden",
    });

    const expand = () => {
      isExpandedRef.current = true;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const targetWidth = labelEl.scrollWidth;
      revealTweenRef.current?.kill();

      if (reduceMotion) {
        gsap.set(labelEl, { width: targetWidth, opacity: 1, marginLeft: 6 });
        return;
      }

      revealTweenRef.current = gsap.to(labelEl, {
        width: targetWidth,
        opacity: 1,
        marginLeft: 6,
        duration: 0.22,
        ease: "power2.out",
        overwrite: true,
      });
    };

    const collapse = () => {
      isExpandedRef.current = false;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      revealTweenRef.current?.kill();

      if (reduceMotion) {
        gsap.set(labelEl, { width: 0, opacity: 0, marginLeft: 0 });
        return;
      }

      revealTweenRef.current = gsap.to(labelEl, {
        width: 0,
        opacity: 0,
        marginLeft: 0,
        duration: 0.18,
        ease: "power2.in",
        overwrite: true,
      });
    };

    pillEl.addEventListener("mouseenter", expand);
    pillEl.addEventListener("mouseleave", collapse);
    pillEl.addEventListener("focus", expand);
    pillEl.addEventListener("blur", collapse);

    return () => {
      pillEl.removeEventListener("mouseenter", expand);
      pillEl.removeEventListener("mouseleave", collapse);
      pillEl.removeEventListener("focus", expand);
      pillEl.removeEventListener("blur", collapse);
      revealTweenRef.current?.kill();
    };
  }, [isVisible]);

  // Keep width synced if text length changes while expanded (e.g., switching to "Offer Ended").
  useEffect(() => {
    if (!isExpandedRef.current || !labelRef.current) return;
    gsap.set(labelRef.current, { width: labelRef.current.scrollWidth });
  }, [compactLabel]);

  // Trigger a subtle shake on the clock icon once every minute while the sale is active.
  useEffect(() => {
    if (!isVisible || timeParts.isExpired) return undefined;

    if (lastShakenKeyRef.current === currentMinuteKey) return undefined;
    lastShakenKeyRef.current = currentMinuteKey;

    const iconEl = iconRef.current;
    if (!iconEl) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    shakeTweenRef.current?.kill();
    shakeTweenRef.current = gsap.to(iconEl, {
      keyframes: [
        { rotation: -14, scale: 1.08, duration: 0.08, ease: "power1.inOut" },
        { rotation: 14, scale: 1.08, duration: 0.09, ease: "power1.inOut" },
        { rotation: -10, scale: 1.05, duration: 0.08, ease: "power1.inOut" },
        { rotation: 9, scale: 1.04, duration: 0.08, ease: "power1.inOut" },
        { rotation: -4, scale: 1.02, duration: 0.07, ease: "power1.inOut" },
        { rotation: 0, scale: 1, duration: 0.08, ease: "power2.out" },
      ],
      transformOrigin: "50% 50%",
      force3D: true,
      overwrite: "auto",
      onComplete: () => {
        gsap.set(iconEl, { clearProps: "transform" });
      },
    });

    return () => {
      shakeTweenRef.current?.kill();
    };
  }, [currentMinuteKey, isVisible, timeParts.isExpired]);

  if (!isVisible) return null;

  const isoDuration = timeParts.isExpired
    ? "PT0S"
    : `P${Number(timeParts.days)}DT${Number(timeParts.hours)}H${Number(timeParts.minutes)}M${Number(timeParts.seconds)}S`;

  return (
    <div
      ref={pillRef}
      data-slot="sale-countdown"
      data-expired={timeParts.isExpired ? "true" : "false"}
      tabIndex={0}
      role="status"
      aria-live="off"
      aria-label={timeParts.isExpired ? "Offer ended" : `Sale ends in ${compactLabel}`}
      onClick={(event) => event.stopPropagation()}
      className={cn(
        "inline-flex items-center rounded-lg border-0 bg-neutral-950/75 px-2.5 py-1.5 text-neutral-100 shadow-[0_4px_14px_rgba(0,0,0,0.4)] backdrop-blur-md transition-colors duration-200 hover:bg-neutral-950/88 focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand) select-none cursor-default",
        timeParts.isExpired && "text-neutral-300",
        className,
      )}
    >
      <Clock
        ref={iconRef}
        className={cn(
          "size-3.5 shrink-0 will-change-transform",
          timeParts.isExpired ? "text-neutral-400" : "text-(--color-brand-hover)",
        )}
        strokeWidth={2.25}
        aria-hidden="true"
      />

      <time
        ref={labelRef}
        dateTime={isoDuration}
        suppressHydrationWarning
        style={{ whiteSpace: "nowrap", display: "inline-block" }}
        className={cn(
          "font-mono text-[11px] font-semibold tracking-wider tabular-nums leading-none",
          timeParts.isExpired ? "text-neutral-300 uppercase tracking-[0.06em]" : "text-neutral-100",
        )}
      >
        {compactLabel}
      </time>
    </div>
  );
}
