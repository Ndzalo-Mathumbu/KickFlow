"use client";

import { useSearchParams } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { countActiveShopFilters } from "../_lib/helper";

export default function MobileFilterSummary({ onOpenFilters }) {
  const search = useSearchParams();
  const filterCount = countActiveShopFilters(search);

  const clearAllFilters = () => {
    // Ask the existing Sidebar to reset its controlled filter state and update the URL.
    window.dispatchEvent(new Event("kickflow:clear-shop-filters"));
  };

  return (
    <div className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-(--color-border)/70 bg-(--color-background) px-3 py-2 text-sm md:hidden">
      <button
        type="button"
        onClick={onOpenFilters}
        aria-label={`Open filters, ${filterCount} active`}
        className="inline-flex min-h-9 min-w-0 items-center gap-2 rounded-full border border-(--color-border) bg-(--color-surface-secondary)/70 px-3 text-(--color-text-secondary) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
      >
        <SlidersHorizontal aria-hidden="true" className="size-4 shrink-0 text-(--color-brand-hover)" />
        <span className="truncate">Filters Applied</span>
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-(--color-brand-subtle) text-xs font-semibold text-(--color-brand-hover)">
          {filterCount}
        </span>
      </button>

      {filterCount > 0 && (
        <button
          type="button"
          onClick={clearAllFilters}
          className="min-h-9 shrink-0 rounded-full px-2 text-xs text-(--color-text-muted) underline-offset-4 hover:text-(--color-text-primary) hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
        >
          Clear All
        </button>
      )}
    </div>
  );
}
