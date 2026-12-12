"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";

export default function TrendingError({ reset }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center justify-center px-4 py-20 text-center">
      <div className="w-full rounded-3xl border border-(--color-border)/60 bg-(--color-surface-secondary)/55 px-6 py-12 sm:px-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--color-brand-hover)">
          / Trending Unavailable
        </p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-(--color-text-primary) sm:text-3xl">
          Couldn&apos;t load the live charts
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-(--color-text-secondary)">
          Something interrupted our 7-day activity rankings. Try refreshing the charts or continue
          browsing the catalogue.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset?.()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-(--color-brand) px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-(--color-brand-hover)"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>Try Again</span>
          </button>
          <Link
            href="/shop"
            className="inline-flex items-center rounded-full border border-(--color-border) bg-(--color-background)/70 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-(--color-text-primary) transition hover:border-(--color-brand-hover) hover:text-(--color-brand-hover)"
          >
            Browse Shop
          </Link>
        </div>
      </div>
    </div>
  );
}
