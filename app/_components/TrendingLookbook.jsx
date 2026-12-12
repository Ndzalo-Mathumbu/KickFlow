"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  Flame,
  ImageOff,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/app/_lib/utils";

const CHART_TABS = [
  { key: "all", label: "All Charts" },
  { key: "trending", label: "Trending Right Now" },
  { key: "momentum", label: "Gaining Momentum" },
  { key: "most-wanted", label: "Most Wanted" },
];

function formatRank(rank) {
  return String(rank).padStart(2, "0");
}

function TrendingCardImage({ src, images = [], alt, priority = false }) {
  const candidates = [];
  if (src) candidates.push(src);
  for (const url of images) {
    if (url && !candidates.includes(url)) candidates.push(url);
  }

  const [candidateIndex, setCandidateIndex] = useState(0);
  const activeSrc = candidates[candidateIndex] ?? null;

  if (!activeSrc) {
    return (
      <div className="flex size-full flex-col items-center justify-center gap-2 bg-(--color-surface-secondary) p-4 text-center text-(--color-text-muted)">
        <ImageOff className="size-6 opacity-60" aria-hidden="true" />
        <span className="text-[10px] font-medium uppercase tracking-[0.14em]">
          Image unavailable
        </span>
      </div>
    );
  }

  return (
    <Image
      key={activeSrc}
      src={activeSrc}
      alt={alt}
      fill
      priority={priority}
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
      unoptimized
      onError={() => setCandidateIndex((idx) => idx + 1)}
      className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
    />
  );
}

function EditorialTrendingCard({
  product,
  rank,
  badge,
  badgeTone = "brand",
  metaLine,
  priority = false,
}) {
  return (
    <Link
      href={product.href}
      className="group flex min-w-0 flex-col focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--color-brand)"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-(--color-border)/45 bg-[#f4f4f6] shadow-[0_12px_28px_-20px_rgba(0,0,0,0.85)] transition-colors duration-300 group-hover:border-(--color-brand)/60">
        <TrendingCardImage
          src={product.imageUrl}
          images={product.images}
          alt={`${product.brand} ${product.name}`}
          priority={priority}
        />

        {/* Rank pill (top-left) */}
        <span
          className={cn(
            "pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold tabular-nums tracking-[0.12em] backdrop-blur-md",
            rank === 1
              ? "bg-(--color-brand) text-white shadow-[0_6px_18px_-4px_rgba(124,58,237,0.75)]"
              : "bg-black/75 text-white/90",
          )}
        >
          #{formatRank(rank)}
        </span>

        {/* Signal / Growth badge (top-right) */}
        {badge && (
          <span
            className={cn(
              "pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.06em] backdrop-blur-md",
              badgeTone === "emerald"
                ? "bg-emerald-950/85 text-emerald-300 ring-1 ring-emerald-400/35"
                : badgeTone === "violet"
                  ? "bg-[#1a112e]/88 text-violet-200 ring-1 ring-violet-400/35"
                  : "bg-black/78 text-white/95 ring-1 ring-white/15",
            )}
          >
            {badge}
          </span>
        )}
      </div>

      <div className="mt-3.5 min-w-0 space-y-1 px-0.5">
        <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-(--color-text-muted)">
          {product.brand}
        </p>
        <h3 className="truncate text-sm font-semibold tracking-tight text-(--color-text-primary) transition-colors group-hover:text-(--color-brand-hover) sm:text-[15px]">
          {product.name}
        </h3>
        <p className="truncate text-xs text-(--color-text-muted)">
          {metaLine || product.subtitle}
        </p>
      </div>
    </Link>
  );
}

function SectionEmptyState({ title, description }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-(--color-border)/55 bg-(--color-surface-secondary)/45 px-6 py-12 text-center">
      <p className="text-sm font-semibold text-(--color-text-primary)">{title}</p>
      <p className="mt-1.5 max-w-md text-xs leading-6 text-(--color-text-muted)">{description}</p>
      <Link
        href="/shop"
        className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-(--color-border) bg-(--color-background)/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-(--color-text-primary) transition hover:border-(--color-brand-hover) hover:text-(--color-brand-hover)"
      >
        <span>Browse Shop</span>
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}

function formatTrendingSignals(metrics) {
  const parts = [];
  if (metrics.purchases > 0) {
    parts.push(`${metrics.purchases} ${metrics.purchases === 1 ? "drop sold" : "drops sold"}`);
  }
  if (metrics.cartAdds > 0) {
    parts.push(`${metrics.cartAdds} in ${metrics.cartAdds === 1 ? "bag" : "bags"}`);
  }
  if (metrics.wishlists > 0) {
    parts.push(`${metrics.wishlists} ${metrics.wishlists === 1 ? "save" : "saves"}`);
  }
  if (metrics.views > 0) {
    parts.push(`${metrics.views} ${metrics.views === 1 ? "view" : "views"}`);
  }
  return parts.slice(0, 3).join(" · ");
}

export default function TrendingLookbook({
  windowDays = 7,
  trendingRightNow = [],
  gainingMomentum = [],
  mostAddedToCart = [],
  mostWishlisted = [],
}) {
  const [activeTab, setActiveTab] = useState("all");

  const showTrending = activeTab === "all" || activeTab === "trending";
  const showMomentum = activeTab === "all" || activeTab === "momentum";
  const showMostWanted = activeTab === "all" || activeTab === "most-wanted";

  return (
    <div className="flex w-full min-w-0 flex-col gap-12">
      {/* Editorial Section Bar (mirrors CollectionsLookbook bar) */}
      <nav
        aria-label="Trending charts navigation"
        className="w-full min-w-0 border-y border-(--color-border)/50 py-3.5"
      >
        <div className="custom-scrollbar flex items-center justify-start gap-x-5 gap-y-2 overflow-x-auto px-1 sm:gap-x-7 md:justify-center">
          {CHART_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                aria-pressed={isActive}
                className={cn(
                  "relative shrink-0 cursor-pointer whitespace-nowrap pb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors",
                  isActive
                    ? "text-(--color-text-primary) after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-(--color-brand)"
                    : "text-(--color-text-muted) hover:text-(--color-text-primary)",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Section 1: Trending Right Now */}
      {showTrending && (
        <section
          id="trending-right-now"
          aria-labelledby="trending-right-now-heading"
          className="scroll-mt-8"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Flame className="size-4 text-(--color-brand-hover)" aria-hidden="true" />
                <h2
                  id="trending-right-now-heading"
                  className="text-xs font-bold uppercase tracking-[0.18em] text-(--color-text-primary)"
                >
                  Trending Right Now
                </h2>
              </div>
              <p className="text-xs text-(--color-text-muted)">
                Weighted 7-day heat across views, wishlists, cart adds, and verified purchases.
              </p>
            </div>
            <span className="rounded-full border border-(--color-border)/60 bg-(--color-surface-secondary)/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-(--color-text-muted)">
              Last {windowDays} Days
            </span>
          </div>

          {trendingRightNow.length > 0 ? (
            <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {trendingRightNow.map((entry, idx) => (
                <EditorialTrendingCard
                  key={entry.product.id}
                  product={entry.product}
                  rank={entry.rank}
                  badge={`${entry.score} pts`}
                  badgeTone="violet"
                  metaLine={formatTrendingSignals(entry.metrics) || entry.product.subtitle}
                  priority={idx < 4}
                />
              ))}
            </div>
          ) : (
            <SectionEmptyState
              title="No trending activity recorded yet"
              description="As sneakerheads view silhouettes, save favorites, add to bag, and complete purchases over the past 7 days, the hottest pairs will surface here."
            />
          )}
        </section>
      )}

      {/* Section 2: Gaining Momentum */}
      {showMomentum && (
        <section
          id="gaining-momentum"
          aria-labelledby="gaining-momentum-heading"
          className="scroll-mt-8"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <TrendingUp className="size-4 text-emerald-400" aria-hidden="true" />
                <h2
                  id="gaining-momentum-heading"
                  className="text-xs font-bold uppercase tracking-[0.18em] text-(--color-text-primary)"
                >
                  Gaining Momentum
                </h2>
              </div>
              <p className="text-xs text-(--color-text-muted)">
                Fastest-rising silhouettes comparing this week&apos;s activity against the prior{" "}
                {windowDays} days.
              </p>
            </div>
            <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
              7d vs Prior 7d
            </span>
          </div>

          {gainingMomentum.length > 0 ? (
            <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {gainingMomentum.map((entry) => (
                <EditorialTrendingCard
                  key={entry.product.id}
                  product={entry.product}
                  rank={entry.rank}
                  badge={
                    entry.isBreakout
                      ? `+${entry.growthPercent}% · New`
                      : `+${entry.growthPercent}%`
                  }
                  badgeTone="emerald"
                  metaLine={
                    entry.previousScore > 0
                      ? `${entry.currentScore} pts vs ${entry.previousScore} pts prior week`
                      : `Breakout week · ${formatTrendingSignals(entry.metrics)}`
                  }
                />
              ))}
            </div>
          ) : (
            <SectionEmptyState
              title="No breakout risers yet"
              description="Once silhouettes build stronger momentum over the previous 7-day baseline, accelerating pairs and growth percentages will appear here."
            />
          )}
        </section>
      )}

      {/* Section 3: Most Wanted (Two Separate Independent Unique-Buyer Rankings) */}
      {showMostWanted && (
        <section
          id="most-wanted"
          aria-labelledby="most-wanted-heading"
          className="flex flex-col gap-10 scroll-mt-8"
        >
          <div className="space-y-1 border-b border-(--color-border)/45 pb-4">
            <h2
              id="most-wanted-heading"
              className="text-xs font-bold uppercase tracking-[0.18em] text-(--color-text-primary)"
            >
              Most Wanted
            </h2>
            <p className="text-xs text-(--color-text-muted)">
              Two independent 7-day charts counted strictly by unique buyers — no inflated repeat
              toggles.
            </p>
          </div>

          {/* 3A: Most Added to Cart */}
          <div aria-labelledby="most-added-to-cart-heading" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="size-4 text-(--color-brand-hover)" aria-hidden="true" />
                <h3
                  id="most-added-to-cart-heading"
                  className="text-xs font-bold uppercase tracking-[0.16em] text-(--color-text-primary)"
                >
                  Most Added to Cart
                </h3>
              </div>
              <span className="text-[11px] text-(--color-text-muted)">
                Unique buyers · Last {windowDays} days
              </span>
            </div>

            {mostAddedToCart.length > 0 ? (
              <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {mostAddedToCart.map((entry) => (
                  <EditorialTrendingCard
                    key={entry.product.id}
                    product={entry.product}
                    rank={entry.rank}
                    badge={`${entry.uniqueUsers} ${entry.uniqueUsers === 1 ? "buyer" : "buyers"}`}
                    badgeTone="dark"
                    metaLine={`Added to bag by ${entry.uniqueUsers} unique ${
                      entry.uniqueUsers === 1 ? "buyer" : "buyers"
                    }`}
                  />
                ))}
              </div>
            ) : (
              <SectionEmptyState
                title="No cart leaders in the last 7 days"
                description="Silhouettes added to shopping bags by unique buyers over the last 7 days will rank here."
              />
            )}
          </div>

          {/* 3B: Most Wishlisted */}
          <div aria-labelledby="most-wishlisted-heading" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bookmark className="size-4 text-(--color-brand-hover)" aria-hidden="true" />
                <h3
                  id="most-wishlisted-heading"
                  className="text-xs font-bold uppercase tracking-[0.16em] text-(--color-text-primary)"
                >
                  Most Wishlisted
                </h3>
              </div>
              <span className="text-[11px] text-(--color-text-muted)">
                Unique buyers · Last {windowDays} days
              </span>
            </div>

            {mostWishlisted.length > 0 ? (
              <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {mostWishlisted.map((entry) => (
                  <EditorialTrendingCard
                    key={entry.product.id}
                    product={entry.product}
                    rank={entry.rank}
                    badge={`${entry.uniqueUsers} ${entry.uniqueUsers === 1 ? "save" : "saves"}`}
                    badgeTone="violet"
                    metaLine={`Wishlisted by ${entry.uniqueUsers} unique ${
                      entry.uniqueUsers === 1 ? "buyer" : "buyers"
                    }`}
                  />
                ))}
              </div>
            ) : (
              <SectionEmptyState
                title="No wishlist leaders in the last 7 days"
                description="Silhouettes saved by unique buyers over the last 7 days will rank here."
              />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
