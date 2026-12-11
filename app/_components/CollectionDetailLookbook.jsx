"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/app/_lib/utils";
import { EditorialGroupCard, EditorialSneakerCard } from "./CollectionsLookbook";

export default function CollectionDetailLookbook({ collection }) {
  const [activeFilterSlug, setActiveFilterSlug] = useState("all");

  const filteredProducts = useMemo(() => {
    if (activeFilterSlug === "all") return collection.products;
    return collection.products.filter((product) => {
      const target = collection.kind === "brand" ? product.category : product.brand;
      const slug = String(target ?? "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      return slug === activeFilterSlug;
    });
  }, [activeFilterSlug, collection.kind, collection.products]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-12">
      {/* Dynamic Sub-Category / Sub-Brand Editorial Navigation Bar */}
      <nav
        aria-label={`${collection.title} filters`}
        className="w-full min-w-0 border-y border-(--color-border)/50 py-3.5"
      >
        <div className="custom-scrollbar flex items-center justify-start gap-x-5 gap-y-2 overflow-x-auto px-1 sm:gap-x-6 md:justify-center">
          <Link
            href="/collections"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap pb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-(--color-text-muted) transition-colors hover:text-(--color-text-primary)"
          >
            <ArrowLeft className="size-3" aria-hidden="true" />
            All Collections
          </Link>

          <button
            type="button"
            onClick={() => setActiveFilterSlug("all")}
            aria-pressed={activeFilterSlug === "all"}
            className={cn(
              "relative shrink-0 cursor-pointer whitespace-nowrap pb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors",
              activeFilterSlug === "all"
                ? "text-(--color-text-primary) after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-(--color-brand)"
                : "text-(--color-text-muted) hover:text-(--color-text-primary)",
            )}
          >
            All {collection.title}
          </button>

          {(collection.subCategories ?? []).map((sub) => {
            const isActive = activeFilterSlug === sub.slug;
            return (
              <button
                key={sub.slug}
                type="button"
                onClick={() => setActiveFilterSlug(sub.slug)}
                aria-pressed={isActive}
                className={cn(
                  "relative shrink-0 cursor-pointer whitespace-nowrap pb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors",
                  isActive
                    ? "text-(--color-text-primary) after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-(--color-brand)"
                    : "text-(--color-text-muted) hover:text-(--color-text-primary)",
                )}
              >
                {sub.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Collection Archive Grid */}
      <section id="collection-archive" aria-labelledby="collection-grid-heading" className="scroll-mt-8">
        <div className="mb-6 flex items-end justify-between gap-3">
          <h2
            id="collection-grid-heading"
            className="text-xs font-bold uppercase tracking-[0.18em] text-(--color-text-primary)"
          >
            {collection.title} Archive
          </h2>
          <span className="text-xs text-(--color-text-muted)">
            {filteredProducts.length} {filteredProducts.length === 1 ? "silhouette" : "silhouettes"}
          </span>
        </div>

        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredProducts.map((product, index) => (
              <EditorialSneakerCard
                key={product.id}
                product={product}
                priority={index < 4}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-(--color-border)/60 bg-(--color-surface-secondary)/50 px-6 py-12 text-center">
            <p className="text-sm font-medium text-(--color-text-secondary)">
              No silhouettes match this filter yet.
            </p>
          </div>
        )}
      </section>

      {/* Cross-Navigation: Other Brands */}
      {collection.otherBrands?.length > 0 && (
        <section aria-labelledby="explore-brands-heading">
          <h2
            id="explore-brands-heading"
            className="mb-6 text-xs font-bold uppercase tracking-[0.18em] text-(--color-text-primary)"
          >
            Explore Brands
          </h2>
          <div className="grid grid-cols-1 gap-5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {collection.otherBrands.map((group) => (
              <EditorialGroupCard
                key={group.slug}
                href={group.href}
                title={group.brand}
                imageUrl={group.coverImage}
                imageAlt={group.coverAlt}
                uppercase
              />
            ))}
          </div>
        </section>
      )}

      {/* Cross-Navigation: Other Categories */}
      {collection.otherCategories?.length > 0 && (
        <section aria-labelledby="explore-categories-heading">
          <h2
            id="explore-categories-heading"
            className="mb-6 text-xs font-bold uppercase tracking-[0.18em] text-(--color-text-primary)"
          >
            Explore Categories
          </h2>
          <div className="grid grid-cols-1 gap-5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {collection.otherCategories.map((group) => (
              <EditorialGroupCard
                key={group.slug}
                href={group.href}
                title={group.category}
                imageUrl={group.coverImage}
                imageAlt={group.coverAlt}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
