"use client";

import { Crown, Flame, Sparkles, Tag, TrendingDown, Zap } from "lucide-react";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { cn } from "@/app/_lib/utils";

const BADGE_ICONS = {
  flame: Flame,
  zap: Zap,
  sparkles: Sparkles,
  crown: Crown,
  "trending-down": TrendingDown,
  tag: Tag,
};

/**
 * Promotional badge for a KickFlow sneaker card.
 *
 * Default state: shows only the icon inside a compact pill.
 * On hover: the pill expands horizontally to reveal the text label.
 *
 * GSAP is used for the expand/collapse because CSS max-width transitions
 * on "auto" do not animate reliably across browsers. GSAP can tween to
 * an exact pixel value, giving us a smooth, physics-free easing.
 *
 * Animation design:
 *   - mouseenter: expand the label span from width 0 to its natural scrollWidth,
 *     while fading it in (opacity 0 → 1). The pill grows with it.
 *   - mouseleave: reverse — collapse back to 0 and fade out.
 *   - Each card keeps its own GSAP timeline so hovering card A does not
 *     interfere with an animation in progress on card B.
 */
export default function SaleBadge({ config, className }) {
  const label = config?.label;

  // Refs to the DOM nodes we animate
  const labelRef = useRef(null);
  const tweenRef = useRef(null); // stores the active GSAP tween so we can reverse it

  useEffect(() => {
    if (!label) return undefined;
    const labelEl = labelRef.current;
    if (!labelEl) return undefined;

    // Measure the natural width of the label text before we collapse it.
    // We read scrollWidth here (before hiding) so GSAP knows the target value.
    const naturalWidth = labelEl.scrollWidth;

    // Start collapsed: width 0, invisible, no left margin
    gsap.set(labelEl, { width: 0, opacity: 0, marginLeft: 0, overflow: "hidden" });

    const badgeEl = labelEl.closest("[data-slot='sale-badge']");
    if (!badgeEl) return undefined;

    const expand = () => {
      // Kill any in-progress tween before starting a new one to prevent jank
      if (tweenRef.current) tweenRef.current.kill();
      tweenRef.current = gsap.to(labelEl, {
        width: naturalWidth,
        opacity: 1,
        marginLeft: 4, // small gap between icon and label (px)
        duration: 0.22,
        ease: "power2.out",
        overwrite: true,
      });
    };

    const collapse = () => {
      if (tweenRef.current) tweenRef.current.kill();
      tweenRef.current = gsap.to(labelEl, {
        width: 0,
        opacity: 0,
        marginLeft: 0,
        duration: 0.18,
        ease: "power2.in",
        overwrite: true,
      });
    };

    badgeEl.addEventListener("mouseenter", expand);
    badgeEl.addEventListener("mouseleave", collapse);

    // Clean up listeners and any live tween when the component unmounts
    return () => {
      badgeEl.removeEventListener("mouseenter", expand);
      badgeEl.removeEventListener("mouseleave", collapse);
      if (tweenRef.current) tweenRef.current.kill();
    };
  }, [label]); // re-initialise if the label text changes

  if (!label) return null;

  const Icon = BADGE_ICONS[config.icon] ?? Tag;
  const isTopTier = config.tier === 1;

  return (
    <span
      data-slot="sale-badge"
      data-tier={config.tier}
      className={cn(
        // flex + items-center so the icon and the animated label sit on one baseline
        "inline-flex items-center rounded-lg border-0 px-2.5 py-1 text-[10px] font-bold tracking-[0.09em] uppercase backdrop-blur-sm select-none cursor-default",
        config.containerClass,
        className,
      )}
    >
      {/* Pulsing dot for top-tier badges (Biggest Sale, Flash Sale) */}
      {isTopTier ? (
        <span className="relative flex size-1.5 mr-1.5" aria-hidden="true">
          <span
            className={cn(
              "absolute inline-flex h-full w-full animate-ping rounded-full opacity-50",
              config.dotClass,
            )}
          />
          <span
            className={cn(
              "relative inline-flex size-1.5 rounded-full",
              config.dotClass,
            )}
          />
        </span>
      ) : null}

      {/* Icon is always visible */}
      <Icon className="size-3 shrink-0" strokeWidth={2.25} aria-hidden="true" />

      {/* Label is hidden by default; GSAP expands it on hover.
          white-space: nowrap prevents the text from wrapping during the width tween. */}
      <span
        ref={labelRef}
        style={{ whiteSpace: "nowrap", display: "inline-block" }}
        aria-hidden="true" // screen readers get the full label from the parent aria-label
      >
        {config.label}
      </span>
    </span>
  );
}
