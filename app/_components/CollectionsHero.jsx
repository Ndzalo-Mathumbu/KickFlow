"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { addidaShoe, jordan1, nikeShoe, timberlandBoot } from "@/AwsS3Files";

const HERO_SLIDES = [
  {
    key: "nike",
    src: nikeShoe,
    alt: "Nike archival sneaker studio profile",
    label: "Nike Archive",
  },
  {
    key: "jordan",
    src: jordan1,
    alt: "Air Jordan 1 archival sneaker studio profile",
    label: "Air Jordan 1",
  },
  {
    key: "adidas",
    src: addidaShoe,
    alt: "Adidas originals sneaker studio profile",
    label: "Adidas Originals",
  },
  {
    key: "luka",
    src: timberlandBoot,
    alt: "Jordan Luka 5 sneaker studio profile",
    label: "Luka 5",
  },
];

function formatSlideNumber(num) {
  return String(num).padStart(2, "0");
}

export default function CollectionsHero({
  breadcrumbs = [
    { label: "Home", href: "/" },
    { label: "Collections", href: "/collections" },
  ],
  eyebrow = "/ The Collection",
  headline = "THE SNEAKER ROOM",
  description = "Every silhouette. Every era. Step inside KickFlow's curated catalogue.",
  ctaLabel = "EXPLORE COLLECTION",
  preferredSlideKey = "nike",
  exploreHref = "#collection-archive",
}) {
  const initialIndex = Math.max(
    0,
    HERO_SLIDES.findIndex((slide) => slide.key === preferredSlideKey),
  );
  const [slideIndex, setSlideIndex] = useState(initialIndex);
  const shouldReduceMotion = useReducedMotion();
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const pointerStartX = useRef(null);

  const activeSlide = HERO_SLIDES[slideIndex] ?? HERO_SLIDES[0];
  const progressPercent = ((slideIndex + 1) / HERO_SLIDES.length) * 100;

  const goPrev = useCallback(() => {
    setSlideIndex((current) => (current - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  const goNext = useCallback(() => {
    setSlideIndex((current) => (current + 1) % HERO_SLIDES.length);
  }, []);

  const shoeTransition = shouldReduceMotion
    ? { duration: 0.15 }
    : { duration: 0.42, ease: [0.22, 1, 0.36, 1] };

  return (
    <section
      aria-label="Collection editorial hero"
      className="relative w-full min-w-0 overflow-hidden rounded-3xl border border-(--color-border)/55 bg-gradient-to-br from-[#121218] via-[#171720] to-[#0a0a0e] px-5 py-9 sm:px-10 sm:py-12 lg:px-16 lg:py-14"
    >
      {/* Animated ambient purple studio lighting matching KickFlow's violet brand accent */}
      <motion.div
        aria-hidden="true"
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
        className="pointer-events-none absolute -right-24 top-1/2 h-[320px] w-[320px] -translate-y-1/2 rounded-full bg-(--color-brand)/26 blur-[110px] sm:h-[480px] sm:w-[480px]"
      />
      <motion.div
        aria-hidden="true"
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
        className="pointer-events-none absolute right-[16%] top-[14%] h-56 w-64 rounded-full bg-fuchsia-600/18 blur-[100px] sm:h-72 sm:w-80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-white/[0.03] blur-[90px]"
      />

      {/* Top Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="relative z-10 mb-6 flex flex-wrap items-center gap-2 text-xs tracking-wide text-(--color-text-muted) sm:mb-8"
      >
        {breadcrumbs.map((crumb, index) => {
          const isLast = index === breadcrumbs.length - 1;
          return (
            <span key={`${crumb.label}-${index}`} className="inline-flex min-w-0 items-center gap-2">
              {index > 0 && <span aria-hidden="true" className="opacity-45">/</span>}
              {isLast || !crumb.href ? (
                <span className="truncate font-medium text-(--color-text-secondary)">
                  {crumb.label}
                </span>
              ) : (
                <Link
                  href={crumb.href}
                  className="transition-colors hover:text-(--color-text-primary)"
                >
                  {crumb.label}
                </Link>
              )}
            </span>
          );
        })}
      </nav>

      {/* Main Split Editorial Grid */}
      <div className="relative z-10 grid min-w-0 items-center gap-6 md:gap-8 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.35fr)] lg:gap-8">
        {/* Left: Center-Aligned Editorial Copy */}
        <div className="flex min-w-0 flex-col justify-center">
          <p className="text-xs font-medium tracking-[0.18em] text-(--color-brand-hover)">
            {eyebrow}
          </p>
          <h1 className="mt-3.5 break-words whitespace-pre-line text-3xl font-bold leading-[1.04] tracking-[-0.02em] text-(--color-text-primary) sm:mt-4 sm:text-5xl lg:text-[3.5rem]">
            {headline}
          </h1>
          <p className="mt-4 max-w-md text-sm leading-7 text-(--color-text-secondary) sm:mt-5 sm:text-[15px]">
            {description}
          </p>
          <div className="mt-6 sm:mt-7">
            <a
              href={exploreHref}
              className="group/cta inline-flex items-center gap-1.5 border-b border-(--color-text-primary)/60 pb-1 text-xs font-semibold uppercase tracking-[0.14em] text-(--color-text-primary) transition hover:border-(--color-brand-hover) hover:text-(--color-brand-hover)"
            >
              <span>{ctaLabel}</span>
              <ArrowUpRight
                className="size-3.5 transition-transform duration-200 group-hover/cta:-translate-y-0.5 group-hover/cta:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>

        {/* Right: Large 3D Floating Studio Sneaker — Static on initial load; scales out/in ONLY on user click or drag/swipe */}
        <div
          className="group relative flex h-[340px] w-full min-w-0 cursor-grab touch-pan-y select-none items-center justify-center active:cursor-grabbing sm:h-[440px] md:h-[500px] lg:h-[560px] xl:h-[600px]"
          onPointerDown={(event) => {
            if (event.pointerType === "mouse") {
              pointerStartX.current = event.clientX;
            }
          }}
          onPointerUp={(event) => {
            if (pointerStartX.current === null) return;
            const deltaX = event.clientX - pointerStartX.current;
            pointerStartX.current = null;
            if (Math.abs(deltaX) >= 40) {
              if (deltaX < 0) goNext();
              else goPrev();
            }
          }}
          onPointerCancel={() => {
            pointerStartX.current = null;
          }}
          onTouchStart={(event) => {
            if (event.touches.length !== 1) return;
            touchStartX.current = event.touches[0].clientX;
            touchStartY.current = event.touches[0].clientY;
          }}
          onTouchEnd={(event) => {
            if (touchStartX.current === null || touchStartY.current === null) return;
            const touch = event.changedTouches[0];
            const deltaX = touch.clientX - touchStartX.current;
            const deltaY = touch.clientY - touchStartY.current;
            touchStartX.current = null;
            touchStartY.current = null;
            if (Math.abs(deltaX) >= 35 && Math.abs(deltaX) > Math.abs(deltaY)) {
              if (deltaX < 0) goNext();
              else goPrev();
            }
          }}
        >
          {/* Animated ambient violet aura behind the shoe */}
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
            className="pointer-events-none absolute inset-x-6 top-1/2 h-56 -translate-y-1/2 rounded-full bg-(--color-brand)/26 blur-3xl sm:h-72"
          />

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeSlide.key}
              initial={shouldReduceMotion ? { opacity: 0 } : { scale: 0, opacity: 0, rotate: -10 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1, rotate: -4 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { scale: 0, opacity: 0, rotate: -10 }}
              transition={shoeTransition}
              className="relative flex size-full items-center justify-center will-change-transform"
            >
              {/* Grounded elliptical studio floor shadow that scales in/out with the shoe */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 h-10 w-[82%] max-w-2xl rounded-full bg-black/75 blur-2xl transition-all duration-500 ease-out group-hover:scale-95 group-hover:opacity-75 sm:bottom-5"
              />

              <div
                className="relative size-full scale-[1.35] transition-transform duration-500 ease-out group-hover:-translate-y-2 group-hover:rotate-2 sm:scale-[1.42] lg:scale-[1.52]"
                style={{
                  filter:
                    "drop-shadow(0 32px 44px rgba(0, 0, 0, 0.5)) drop-shadow(0 14px 26px rgba(124, 58, 237, 0.22))",
                }}
              >
                <Image
                  src={activeSlide.src}
                  alt={activeSlide.alt}
                  fill
                  priority
                  draggable={false}
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 95vw, 960px"
                  className="pointer-events-none object-contain"
                />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom-Right Minimal Slide Indicator (01 —— 04 ← →) */}
      {HERO_SLIDES.length > 1 && (
        <div className="relative z-10 mt-6 flex items-center justify-end gap-4 sm:mt-4">
          <div className="flex items-center gap-3 text-[11px] font-medium tabular-nums tracking-[0.16em] text-(--color-text-muted)">
            <span className="text-(--color-text-primary)">
              {formatSlideNumber(slideIndex + 1)}
            </span>
            <span
              aria-hidden="true"
              className="relative h-px w-14 overflow-hidden bg-(--color-border-strong)"
            >
              <span
                className="absolute inset-y-0 left-0 bg-(--color-brand-hover) transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </span>
            <span>{formatSlideNumber(HERO_SLIDES.length)}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous featured sneaker"
              className="grid size-8 cursor-pointer place-items-center rounded-full border border-(--color-border)/70 bg-(--color-background)/40 text-(--color-text-secondary) transition hover:border-(--color-brand-hover) hover:text-(--color-text-primary) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next featured sneaker"
              className="grid size-8 cursor-pointer place-items-center rounded-full border border-(--color-border)/70 bg-(--color-background)/40 text-(--color-text-secondary) transition hover:border-(--color-brand-hover) hover:text-(--color-text-primary) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
            >
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
