"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { addidaShoe, jordan1, nikeShoe, timberlandBoot } from "@/AwsS3Files";

const HERO_SHOES = [
  {
    key: "nike",
    src: nikeShoe,
    alt: "Nike archival sneaker tilted studio profile",
    label: "Nike Archive",
  },
  {
    key: "jordan",
    src: jordan1,
    alt: "Air Jordan 1 tilted studio profile",
    label: "Air Jordan 1",
  },
  {
    key: "adidas",
    src: addidaShoe,
    alt: "Adidas Originals tilted studio profile",
    label: "Adidas Originals",
  },
  {
    key: "luka",
    src: timberlandBoot,
    alt: "Jordan Luka 5 tilted studio profile",
    label: "Luka 5",
  },
];

const SHOE_TILT_DEG = -15;

function formatSlideNumber(num) {
  return String(num).padStart(2, "0");
}

function pickDifferentRandomIndex(currentIndex, total) {
  if (total <= 1) return 0;
  let next = Math.floor(Math.random() * (total - 1));
  if (next >= currentIndex) next += 1;
  return next;
}

export default function TrendingHero({ initialSlideIndex = 0 }) {
  const safeInitial =
    Number.isInteger(initialSlideIndex) &&
    initialSlideIndex >= 0 &&
    initialSlideIndex < HERO_SHOES.length
      ? initialSlideIndex
      : 0;

  // Separate `index` from `transitionVersion` so offscreen IntersectionObserver swaps
  // never unmount/remount the motion layer or risk stalling at opacity: 0.
  const [slideState, setSlideState] = useState({
    index: safeInitial,
    transitionVersion: 0,
  });

  const heroSectionRef = useRef(null);
  const wasVisibleRef = useRef(false);
  const touchStartRef = useRef({ x: null, y: null });
  const pointerStartRef = useRef({ x: null, y: null });
  const shouldReduceMotion = useReducedMotion();

  const activeShoe = HERO_SHOES[slideState.index] ?? HERO_SHOES[0];
  const progressPercent = ((slideState.index + 1) / HERO_SHOES.length) * 100;

  // Preload all hero PNGs on the client so swaps on swipe/click/viewport-exit are instant.
  useEffect(() => {
    if (typeof window === "undefined") return;
    HERO_SHOES.forEach((shoe) => {
      if (!shoe.src) return;
      const img = new window.Image();
      img.src = shoe.src;
    });
  }, []);

  // User-triggered swipe-down / arrow push swap (animates new shoe in from top, pushes current down).
  const pushToRandomShoe = useCallback(() => {
    setSlideState((current) => ({
      index: pickDifferentRandomIndex(current.index, HERO_SHOES.length),
      transitionVersion: current.transitionVersion + 1,
    }));
  }, []);

  // Silent offscreen swap when the hero leaves the viewport (keeps motion layer at opacity: 1, y: 0).
  const swapOffscreenShoe = useCallback(() => {
    setSlideState((current) => ({
      ...current,
      index: pickDifferentRandomIndex(current.index, HERO_SHOES.length),
    }));
  }, []);

  // Randomize the hero shoe only when the thumbnail leaves the viewport / scrollport — never while visible.
  useEffect(() => {
    const target = heroSectionRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return undefined;

    const scrollRoot = target.closest("main") ?? null;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;

        if (entry.isIntersecting) {
          wasVisibleRef.current = true;
        } else if (wasVisibleRef.current) {
          wasVisibleRef.current = false;
          swapOffscreenShoe();
        }
      },
      {
        root: scrollRoot,
        threshold: 0,
      },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [swapOffscreenShoe]);

  const shoeTransition = shouldReduceMotion
    ? { duration: 0.01 }
    : { duration: 0.52, ease: [0.22, 1, 0.36, 1] };

  return (
    <section
      ref={heroSectionRef}
      aria-label="Trending editorial hero"
      className="group/hero relative z-10 mb-6 mt-6 w-full min-w-0 overflow-visible sm:mb-8 sm:mt-8 lg:mb-10 lg:mt-10"
    >
      {/* Short-height editorial card shell; outer container stays overflow-visible so the -15° shoe cleanly breaks out */}
      <div className="relative min-h-[215px] w-full overflow-visible rounded-3xl px-5 py-6 sm:min-h-[235px] sm:px-9 sm:py-7 lg:min-h-[255px] lg:px-14 lg:py-8">
        {/* Clipped background surface, border, and animated ambient purple studio lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl border border-(--color-border)/55 bg-gradient-to-br from-[#121218] via-[#171720] to-[#0a0a0e]"
        >
          {/* Primary purple studio glow — smooth organic movement right in place */}
          <motion.div
            animate={
              shouldReduceMotion
                ? undefined
                : {
                    x: [0, 26, -18, 12, 0],
                    y: [0, -18, 16, -10, 0],
                    scale: [1, 1.12, 0.95, 1.07, 1],
                    opacity: [0.78, 1, 0.84, 0.96, 0.78],
                  }
            }
            transition={{
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="absolute -right-16 top-1/2 h-64 w-64 -translate-y-1/2 rounded-full bg-(--color-brand)/28 blur-[100px] sm:h-80 sm:w-80"
          />

          {/* Secondary soft violet counter-drift aura */}
          <motion.div
            animate={
              shouldReduceMotion
                ? undefined
                : {
                    x: [0, -22, 16, -12, 0],
                    y: [0, 16, -14, 10, 0],
                    scale: [1, 0.94, 1.12, 0.98, 1],
                    opacity: [0.45, 0.74, 0.52, 0.68, 0.45],
                  }
            }
            transition={{
              duration: 7.5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="absolute right-[18%] top-[15%] h-44 w-56 rounded-full bg-fuchsia-600/18 blur-[95px] sm:h-52 sm:w-64"
          />

          <div className="absolute -left-20 -top-20 h-52 w-52 rounded-full bg-white/[0.03] blur-[80px]" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-(--color-brand)/45 to-transparent" />
        </div>

        <div className="relative z-10 grid min-w-0 items-center gap-4 overflow-visible md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] md:gap-4 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
          {/* Left: Compact Editorial Copy */}
          <div className="relative z-10 flex min-w-0 flex-col justify-center">
            <nav
              aria-label="Breadcrumb"
              className="mb-3 flex flex-wrap items-center gap-2 text-[11px] tracking-wide text-(--color-text-muted)"
            >
              <Link href="/" className="transition-colors hover:text-(--color-text-primary)">
                Home
              </Link>
              <span aria-hidden="true" className="opacity-45">
                /
              </span>
              <span className="font-medium text-(--color-text-secondary)">Trending</span>
            </nav>

            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-(--color-brand-hover)">
              / 7-Day Live Pulse
            </p>
            <h1 className="mt-2 break-words text-2xl font-bold leading-[1.03] tracking-[-0.02em] text-(--color-text-primary) sm:text-4xl lg:text-[2.85rem]">
              THE STREETS HAVE SPOKEN.
            </h1>
            <p className="mt-2.5 max-w-md text-xs leading-6 text-(--color-text-secondary) sm:text-sm">
              Explore the most desired sneakers.
            </p>

            <div className="mt-4">
              <a
                href="#trending-right-now"
                className="group/cta inline-flex items-center gap-1.5 border-b border-(--color-text-primary)/60 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-(--color-text-primary) transition hover:border-(--color-brand-hover) hover:text-(--color-brand-hover)"
              >
                <span>EXPLORE CHARTS</span>
                <ArrowUpRight
                  className="size-3.5 transition-transform duration-200 group-hover/cta:-translate-y-0.5 group-hover/cta:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>

          {/* Right: Oversized -15° Left-Tilted PNG Shoe shifted vertically up and extending outside the short card frame */}
          <div
            role="region"
            aria-label="Featured trending sneaker showcase. Swipe down to push in another random sneaker."
            className="group relative z-20 -mb-6 -mt-3 flex h-[245px] w-full min-w-0 cursor-grab select-none items-center justify-center overflow-visible active:cursor-grabbing sm:-mb-8 sm:-mt-4 sm:h-[280px] md:-mb-10 md:-mt-16 md:h-[330px] lg:-mb-10 lg:-mt-20 lg:h-[385px]"
            onPointerDown={(event) => {
              if (event.pointerType === "mouse") {
                pointerStartRef.current = { x: event.clientX, y: event.clientY };
              }
            }}
            onPointerUp={(event) => {
              const { x, y } = pointerStartRef.current;
              pointerStartRef.current = { x: null, y: null };
              if (x === null || y === null) return;
              const deltaY = event.clientY - y;
              const deltaX = event.clientX - x;
              if (deltaY >= 36 && deltaY > Math.abs(deltaX)) {
                pushToRandomShoe();
              }
            }}
            onPointerCancel={() => {
              pointerStartRef.current = { x: null, y: null };
            }}
            onTouchStart={(event) => {
              if (event.touches.length !== 1) return;
              touchStartRef.current = {
                x: event.touches[0].clientX,
                y: event.touches[0].clientY,
              };
            }}
            onTouchEnd={(event) => {
              const { x, y } = touchStartRef.current;
              touchStartRef.current = { x: null, y: null };
              if (x === null || y === null) return;
              const touch = event.changedTouches[0];
              const deltaY = touch.clientY - y;
              const deltaX = touch.clientX - x;
              // Downward swipe triggers the top-to-bottom push-away swap.
              if (deltaY >= 36 && deltaY > Math.abs(deltaX)) {
                pushToRandomShoe();
              }
            }}
          >
            {/* Animated subtle purple spotlight right behind the shoe */}
            <motion.div
              aria-hidden="true"
              animate={
                shouldReduceMotion
                  ? undefined
                  : {
                      scale: [1, 1.1, 0.95, 1],
                      opacity: [0.7, 1, 0.78, 0.7],
                    }
              }
              transition={{
                duration: 5.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="pointer-events-none absolute inset-x-10 top-1/2 z-0 h-36 -translate-y-1/2 rounded-full bg-(--color-brand)/28 blur-3xl sm:h-44"
            />

            {/* Simultaneous top-entry / bottom-exit push transition; always visible at opacity: 1 on load & offscreen swap */}
            <div className="relative z-10 h-full w-full overflow-visible">
              <AnimatePresence mode="sync" initial={false}>
                <motion.div
                  key={slideState.transitionVersion}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 0, y: 0, scale: 1, rotate: SHOE_TILT_DEG }
                      : { y: -180, opacity: 0, scale: 0.92, rotate: SHOE_TILT_DEG }
                  }
                  animate={{ y: 0, opacity: 1, scale: 1, rotate: SHOE_TILT_DEG }}
                  exit={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : { y: 200, opacity: 0, scale: 0.9, rotate: SHOE_TILT_DEG }
                  }
                  transition={shoeTransition}
                  className="pointer-events-none absolute inset-0 flex h-full w-full items-center justify-center overflow-visible will-change-transform"
                >
                  <div
                    className="relative h-full w-full -translate-y-3 scale-[1.36] transition-transform duration-500 ease-out group-hover:scale-[1.4] sm:-translate-y-4 sm:scale-[1.44] sm:group-hover:scale-[1.48] lg:-translate-y-6 lg:scale-[1.54] lg:group-hover:scale-[1.58]"
                    style={{
                      filter:
                        "drop-shadow(0 28px 36px rgba(0, 0, 0, 0.58)) drop-shadow(0 12px 24px rgba(124, 58, 237, 0.25))",
                    }}
                  >
                    <Image
                      src={activeShoe.src}
                      alt={activeShoe.alt}
                      fill
                      priority
                      unoptimized
                      draggable={false}
                      sizes="(max-width: 640px) 95vw, (max-width: 1024px) 65vw, 720px"
                      className="object-contain"
                    />
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Compact Hover-Only Pagination & Arrows (revealed only on hero hover, above overflowing shoe) */}
        {HERO_SHOES.length > 1 && (
          <div className="pointer-events-none absolute bottom-3.5 right-4 z-30 flex items-center gap-2.5 opacity-0 transition-opacity duration-200 group-hover/hero:pointer-events-auto group-hover/hero:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100 sm:bottom-4 sm:right-6">
            <div className="flex items-center gap-2 text-[10px] font-medium tabular-nums tracking-[0.14em] text-(--color-text-muted)">
              <span className="text-(--color-text-primary)">
                {formatSlideNumber(slideState.index + 1)}
              </span>
              <span
                aria-hidden="true"
                className="relative h-px w-9 overflow-hidden bg-(--color-border-strong)"
              >
                <span
                  className="absolute inset-y-0 left-0 bg-(--color-brand-hover) transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </span>
              <span>{formatSlideNumber(HERO_SHOES.length)}</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={pushToRandomShoe}
                aria-label="Show another random sneaker"
                className="grid size-6 cursor-pointer place-items-center rounded-full border border-(--color-border)/70 bg-(--color-background)/60 text-(--color-text-secondary) backdrop-blur-md transition hover:border-(--color-brand-hover) hover:text-(--color-text-primary) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
              >
                <ArrowLeft className="size-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={pushToRandomShoe}
                aria-label="Show next random sneaker"
                className="grid size-6 cursor-pointer place-items-center rounded-full border border-(--color-border)/70 bg-(--color-background)/60 text-(--color-text-secondary) backdrop-blur-md transition hover:border-(--color-brand-hover) hover:text-(--color-text-primary) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
              >
                <ArrowRight className="size-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
