"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ImageOff } from "lucide-react";
import { useMemo, useState } from "react";
import { shouldUnoptimizeImage } from "@/app/_lib/sneaker-card-utils";
import { cn } from "@/app/_lib/utils";

function LookbookImage({ src, alt, sizes, priority = false, imageClassName = "" }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const canRender = Boolean(src) && failedSrc !== src;

  if (!canRender) {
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
      src={src}
      alt={alt}
      fill
      priority={priority}
      sizes={sizes}
      unoptimized={shouldUnoptimizeImage(src)}
      onError={() => setFailedSrc(src)}
      className={cn(
        "object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]",
        imageClassName,
      )}
    />
  );
}

export function EditorialSneakerCard({ product, priority = false }) {
  return (
    <Link
      href={product.href}
      className="group flex min-w-0 flex-col focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--color-brand)"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-(--color-border)/45 bg-[#f4f4f6] shadow-[0_12px_28px_-20px_rgba(0,0,0,0.85)] transition-colors duration-300 group-hover:border-(--color-brand)/60">
        <LookbookImage
          src={product.imageUrl}
          alt={`${product.brand} ${product.name}`}
          priority={priority}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />
      </div>
      <div className="mt-3.5 min-w-0 space-y-1 px-0.5">
        <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-(--color-text-muted)">
          {product.brand}
        </p>
        <h3 className="truncate text-sm font-semibold tracking-tight text-(--color-text-primary) transition-colors group-hover:text-(--color-brand-hover) sm:text-[15px]">
          {product.name}
        </h3>
        <p className="truncate text-xs text-(--color-text-muted)">
          {product.subtitle}
        </p>
      </div>
    </Link>
  );
}

export function EditorialGroupCard({ href, title, imageUrl, imageAlt, uppercase = false }) {
  return (
    <Link
      href={href}
      className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-(--color-border)/55 bg-(--color-surface-secondary)/75 transition duration-300 hover:-translate-y-0.5 hover:border-(--color-brand)/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--color-brand)"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f4f4f6]">
        <LookbookImage
          src={imageUrl}
          alt={imageAlt || title}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />
      </div>
      <div className="flex items-center justify-between gap-2 px-4 py-3.5">
        <span
          className={cn(
            "truncate text-xs font-semibold tracking-[0.12em] text-(--color-text-primary) transition-colors group-hover:text-(--color-brand-hover) sm:text-[13px]",
            uppercase && "uppercase",
          )}
        >
          {title}
        </span>
        <ArrowRight
          className="size-3.5 shrink-0 text-(--color-text-muted) transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-(--color-brand-hover)"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}

export default function CollectionsLookbook({
  products = [],
  featuredProducts = [],
  brandGroups = [],
  categoryGroups = [],
  categories = [],
}) {
  const [activeCategorySlug, setActiveCategorySlug] = useState("all");

  const activeCategoryMeta = useMemo(
    () => categories.find((cat) => cat.slug === activeCategorySlug) ?? null,
    [activeCategorySlug, categories],
  );

  const displayedFeatured = useMemo(() => {
    if (activeCategorySlug === "all") return featuredProducts;
    return products
      .filter((product) => {
        const slug = String(product.category ?? "")
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
        return slug === activeCategorySlug;
      })
      .slice(0, 8);
  }, [activeCategorySlug, featuredProducts, products]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-12">
      {/* Dynamic Horizontal Editorial Sub-Category Bar */}
      <nav
        aria-label="Collection categories"
        className="w-full min-w-0 border-y border-(--color-border)/50 py-3.5"
      >
        <div className="custom-scrollbar flex items-center justify-start gap-x-5 gap-y-2 overflow-x-auto px-1 sm:gap-x-6 md:justify-center">
          <button
            type="button"
            onClick={() => setActiveCategorySlug("all")}
            aria-pressed={activeCategorySlug === "all"}
            className={cn(
              "relative shrink-0 cursor-pointer whitespace-nowrap pb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors",
              activeCategorySlug === "all"
                ? "text-(--color-text-primary) after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-(--color-brand)"
                : "text-(--color-text-muted) hover:text-(--color-text-primary)",
            )}
          >
            All Sneakers
          </button>

          {categories.map((category) => {
            const isActive = activeCategorySlug === category.slug;
            return (
              <button
                key={category.slug}
                type="button"
                onClick={() => setActiveCategorySlug(category.slug)}
                aria-pressed={isActive}
                className={cn(
                  "relative shrink-0 cursor-pointer whitespace-nowrap pb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors",
                  isActive
                    ? "text-(--color-text-primary) after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-(--color-brand)"
                    : "text-(--color-text-muted) hover:text-(--color-text-primary)",
                )}
              >
                {category.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Section 1: Featured Sneakers */}
      <section id="collection-archive" aria-labelledby="featured-sneakers-heading" className="scroll-mt-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="featured-sneakers-heading"
              className="text-xs font-bold uppercase tracking-[0.18em] text-(--color-text-primary)"
            >
              {activeCategoryMeta ? `${activeCategoryMeta.label} Edit` : "Featured Sneakers"}
            </h2>
          </div>
          {activeCategoryMeta && (
            <Link
              href={`/collections/${activeCategoryMeta.slug}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-(--color-brand-hover) transition hover:underline"
            >
              View full {activeCategoryMeta.label} collection
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        {displayedFeatured.length > 0 ? (
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {displayedFeatured.map((product, index) => (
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
              No sneakers archived in this category yet.
            </p>
          </div>
        )}
      </section>

      {/* Section 2: Shop by Brand (randomized cover image per brand on every page load) */}
      <section aria-labelledby="shop-by-brand-heading">
        <div className="mb-6 flex items-end justify-between gap-3">
          <h2
            id="shop-by-brand-heading"
            className="text-xs font-bold uppercase tracking-[0.18em] text-(--color-text-primary)"
          >
            Shop by Brand
          </h2>
        </div>

        {brandGroups.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {brandGroups.map((group) => (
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
        ) : (
          <div className="rounded-2xl border border-(--color-border)/60 bg-(--color-surface-secondary)/50 px-6 py-12 text-center">
            <p className="text-sm text-(--color-text-muted)">No brands available yet.</p>
          </div>
        )}
      </section>

      {/* Section 3: Shop by Category */}
      <section aria-labelledby="shop-by-category-heading">
        <div className="mb-6 flex items-end justify-between gap-3">
          <h2
            id="shop-by-category-heading"
            className="text-xs font-bold uppercase tracking-[0.18em] text-(--color-text-primary)"
          >
            Shop by Category
          </h2>
        </div>

        {categoryGroups.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {categoryGroups.map((group) => (
              <EditorialGroupCard
                key={group.slug}
                href={group.href}
                title={group.category}
                imageUrl={group.coverImage}
                imageAlt={group.coverAlt}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-(--color-border)/60 bg-(--color-surface-secondary)/50 px-6 py-12 text-center">
            <p className="text-sm text-(--color-text-muted)">No categories available yet.</p>
          </div>
        )}
      </section>
    </div>
  );
}
