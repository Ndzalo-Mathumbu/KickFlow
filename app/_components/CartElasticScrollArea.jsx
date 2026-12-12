"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/app/_lib/utils";

const MAX_TRANSLATE_PX = 24;
const MAX_SCALE_BOOST = 0.038;
const WHEEL_RELEASE_MS = 125;

// Computes a soft rubber-band resistance curve so overscroll feels elastic and never stretches awkwardly.
function applyRubberBand(rawDistance, maxDistance) {
  const abs = Math.abs(rawDistance);
  if (abs <= 0) return 0;
  const damped = maxDistance * (1 - Math.exp(-abs / (maxDistance * 2.4)));
  return Math.sign(rawDistance) * Math.min(maxDistance, damped);
}

// Scroll container with hidden scrollbars and subtle elastic top/bottom stretchy overscroll for wheel & touch.
export default function CartElasticScrollArea({
  children,
  className = "",
  contentClassName = "",
  style,
}) {
  const scrollRef = useRef(null);
  const wheelAccumRef = useRef(0);
  const wheelTimerRef = useRef(null);
  const touchStartYRef = useRef(null);
  const reducedMotionRef = useRef(false);
  const isStretchedRef = useRef(false);

  const [stretch, setStretch] = useState({
    offsetY: 0,
    scaleY: 1,
    origin: "center top",
    dragging: false,
  });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = mql.matches;
    const handleChange = (event) => {
      reducedMotionRef.current = event.matches;
    };
    mql.addEventListener("change", handleChange);
    return () => {
      mql.removeEventListener("change", handleChange);
      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
    };
  }, []);

  const releaseStretch = useCallback(() => {
    wheelAccumRef.current = 0;
    isStretchedRef.current = false;
    if (wheelTimerRef.current) {
      clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = null;
    }
    setStretch((current) =>
      current.offsetY === 0 && current.scaleY === 1 && !current.dragging
        ? current
        : {
            offsetY: 0,
            scaleY: 1,
            origin: current.origin,
            dragging: false,
          },
    );
  }, []);

  const applyStretch = useCallback((signedPull, dragging = false) => {
    if (reducedMotionRef.current) return;
    isStretchedRef.current = true;
    const translateY = applyRubberBand(signedPull, MAX_TRANSLATE_PX);
    const ratio = Math.abs(translateY) / MAX_TRANSLATE_PX;
    const scaleY = 1 + ratio * MAX_SCALE_BOOST;
    const origin = translateY >= 0 ? "center top" : "center bottom";

    setStretch({
      offsetY: Number(translateY.toFixed(2)),
      scaleY: Number(scaleY.toFixed(4)),
      origin,
      dragging,
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;

    const handleWheel = (event) => {
      if (reducedMotionRef.current) return;
      const canScroll = el.scrollHeight > el.clientHeight + 2;
      if (!canScroll) return;

      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      const pushingTop = atTop && event.deltaY < 0;
      const pushingBottom = atBottom && event.deltaY > 0;

      if (!pushingTop && !pushingBottom) {
        if (wheelAccumRef.current !== 0) {
          releaseStretch();
        }
        return;
      }

      // Convert wheel delta into signed pull (+ downward at top edge, - upward at bottom edge).
      const deltaPull = pushingTop
        ? Math.min(48, Math.abs(event.deltaY) * 0.42)
        : -Math.min(48, Math.abs(event.deltaY) * 0.42);

      // Reset accumulator if direction reversed.
      if (Math.sign(wheelAccumRef.current) !== 0 && Math.sign(wheelAccumRef.current) !== Math.sign(deltaPull)) {
        wheelAccumRef.current = 0;
      }
      wheelAccumRef.current = Math.max(-180, Math.min(180, wheelAccumRef.current + deltaPull));
      applyStretch(wheelAccumRef.current, true);

      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = setTimeout(() => {
        releaseStretch();
      }, WHEEL_RELEASE_MS);
    };

    const handleTouchStart = (event) => {
      if (event.touches.length !== 1) return;
      touchStartYRef.current = event.touches[0].clientY;
    };

    const handleTouchMove = (event) => {
      if (reducedMotionRef.current || touchStartYRef.current === null || event.touches.length !== 1) {
        return;
      }
      const canScroll = el.scrollHeight > el.clientHeight + 2;
      if (!canScroll) return;

      const deltaY = event.touches[0].clientY - touchStartYRef.current;
      const atTop = el.scrollTop <= 0 && deltaY > 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2 && deltaY < 0;

      if (atTop || atBottom) {
        applyStretch(deltaY * 0.48, true);
      } else if (isStretchedRef.current) {
        releaseStretch();
      }
    };

    const handleTouchEnd = () => {
      touchStartYRef.current = null;
      releaseStretch();
    };

    el.addEventListener("wheel", handleWheel, { passive: true });
    el.addEventListener("touchstart", handleTouchStart, { passive: true });
    el.addEventListener("touchmove", handleTouchMove, { passive: true });
    el.addEventListener("touchend", handleTouchEnd, { passive: true });
    el.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      el.removeEventListener("wheel", handleWheel);
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
      el.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [applyStretch, releaseStretch]);

  const isResting = stretch.offsetY === 0 && stretch.scaleY === 1;

  return (
    <div
      ref={scrollRef}
      style={style}
      className={cn("no-scrollbar overscroll-y-contain", className)}
    >
      <div
        style={{
          transformOrigin: stretch.origin,
          transform: isResting
            ? undefined
            : `translate3d(0, ${stretch.offsetY}px, 0) scaleY(${stretch.scaleY})`,
          transition: stretch.dragging
            ? "transform 60ms linear"
            : "transform 400ms cubic-bezier(0.22, 1.32, 0.36, 1)",
        }}
        className={cn("will-change-transform", contentClassName)}
      >
        {children}
      </div>
    </div>
  );
}
