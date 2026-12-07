"use client";

/* import {

  addToCart,
  createUser,
  createUsers,
  deleteUser,
  updateUser,
  updateUsers,
  createProduct,
  createProducts,
  deleteProducts,
  createCart,
  createCartItems,
  deleteCartItems,
  createAddress,
  checkout,
  selectAddress,
  deleteOrderItem,
  deleteOrderItems,
} from "../_lib/actions";

const Shop = async function () {
  return (
    <form action={deleteUser}>
      <input type="hidden" name="productID" value="18" />
      <input type="radio" name="preferedAddress" value="61" />
      <input type="radio" name="preferedAddress" value="62" />

      <label htmlFor="country">Country</label>
      <input
        type="text"
        id="country"
        name="country"
        placeholder="Enter your country"
      />
      <label htmlFor="city">city</label>
      <input type="text" id="city" name="city" placeholder="Enter your city" />
      <label htmlFor="street">street</label>
      <input
        type="text"
        id="street"
        name="street"
        placeholder="Enter your street"
      />
      <label htmlFor="postalCode">postalCode</label>
      <input
        type="number"
        id="postalCode"
        name="postalCode"
        placeholder="Enter your postalCode"
      />

      <p>KickFlow</p>
      <button>change</button>
    </form>
  );
};

export default Shop;
 */

import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./UI/dropdown-menu";
import { Skeleton } from "./UI/skeleton";
import SneakerCard from "./SneakerCard";
import { useShopStore } from "../_lib/Stores/shop-store";
import { getSneakerPricing } from "../_lib/sneaker-card-utils";
import { countActiveShopFilters } from "../_lib/helper";
import { usePathname, useSearchParams } from "next/navigation";
import gsap from "gsap";
import { SlidersHorizontal, X } from "lucide-react";

const PAGE_SIZE = 12;

const parsePageNumber = (value) => {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
};

const getVisiblePageNumbers = (currentPage, totalPages) => {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  // Keep the endpoints reachable while showing only the current page and its neighbors.
  return [...new Set([
    1,
    Math.max(2, currentPage - 1),
    currentPage,
    Math.min(totalPages - 1, currentPage + 1),
    totalPages,
  ])].sort((left, right) => left - right);
};

const Shop = function () {
  const search = useSearchParams();
  const pathname = usePathname();
  const toolbarRef = useRef(null);
  const pageFromUrl = parsePageNumber(search.get("page"));
  const pageParam = search.get("page");
  const [activeSort, setActiveSort] = useState("featured");
  const [edgeOpen, setEdgeOpen] = useState(false);
  const [edgeFilters, setEdgeFilters] = useState({ filters: [], remove: [], count: 0 });
  const edgeRef = useRef(null);

  useEffect(() => {
    const update = (event) => setEdgeFilters(event.detail);
    window.addEventListener("kickflow:shop-filter-state", update);
    return () => window.removeEventListener("kickflow:shop-filter-state", update);
  }, []);
  useEffect(() => {
    if (!edgeRef.current) return;
    const node = edgeRef.current;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) { node.style.opacity = edgeOpen ? "1" : "0"; node.style.pointerEvents = edgeOpen ? "auto" : "none"; gsap.set(node, { xPercent: edgeOpen ? 0 : 115 }); return; }
    const ctx = gsap.context(() => {
      gsap.to(node, { xPercent: edgeOpen ? 0 : 115, autoAlpha: edgeOpen ? 1 : 0, duration: 0.36, ease: edgeOpen ? "power3.out" : "power3.in", overwrite: "auto", onStart: () => { if (edgeOpen) node.style.pointerEvents = "auto"; }, onComplete: () => { if (!edgeOpen) node.style.pointerEvents = "none"; } });
    }, node);
    return () => ctx.revert();
  }, [edgeOpen]);
  useEffect(() => {
    if (!edgeOpen) return;
    const close = (event) => { if (event.key === "Escape") setEdgeOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [edgeOpen]);

  const numFilters = countActiveShopFilters(search);

  const filteredSneakers = useShopStore((state) => state.sneakers);
  const isLoading = useShopStore((state) => state.isLoading);
  const setSneakers = useShopStore((state) => state.setSneakers);

  const sortedSneakers = useMemo(() => {
    const products = [...filteredSneakers];
    const effectivePrice = (item) => getSneakerPricing(item).discountedPrice;

    switch (activeSort) {
      case "newest":
        return products.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
      case "popular":
        return products.sort((a, b) => Number(b.rate || 0) - Number(a.rate || 0));
      case "price-asc":
        return products.sort((a, b) => effectivePrice(a) - effectivePrice(b));
      case "price-desc":
        return products.sort((a, b) => effectivePrice(b) - effectivePrice(a));
      case "discount":
        return products.sort((a, b) => Number(b.discount || 0) - Number(a.discount || 0));
      default:
        return products.sort((a, b) => Number(a.id) - Number(b.id));
    }
  }, [activeSort, filteredSneakers]);

  // Sorting and filtering happen before these client-side page calculations.
  const totalCount = sortedSneakers.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const visiblePage = Math.min(pageFromUrl, totalPages);
  const paginatedProducts = sortedSneakers.slice(
    (visiblePage - 1) * PAGE_SIZE,
    visiblePage * PAGE_SIZE,
  );
  const firstVisibleItem = totalCount === 0 ? 0 : (visiblePage - 1) * PAGE_SIZE + 1;
  const lastVisibleItem = Math.min(visiblePage * PAGE_SIZE, totalCount);
  const visiblePages = getVisiblePageNumbers(visiblePage, totalPages);

  const updatePageUrl = useCallback((page, replace = false) => {
    const params = new URLSearchParams(window.location.search);
    if (page > 1) params.set("page", String(page));
    else params.delete("page");

    const query = params.toString();
    const nextUrl = `${pathname}${query ? `?${query}` : ""}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl === currentUrl) return;

    // Keep pagination bookmarkable and let browser back/forward restore the selected page.
    window.history[replace ? "replaceState" : "pushState"](null, "", nextUrl);
  }, [pathname]);

  useEffect(() => {
    // Keep an incoming page while products load, then clamp it to the filtered result count.
    const resolvedPage = isLoading ? pageFromUrl : Math.min(pageFromUrl, totalPages);
    const needsUrlCorrection = pageParam !== null && (
      resolvedPage === 1 || String(resolvedPage) !== pageParam
    );
    if (!isLoading && needsUrlCorrection) updatePageUrl(resolvedPage, true);
  }, [isLoading, pageFromUrl, pageParam, totalPages, updatePageUrl]);

  const scrollToCatalogStart = () => {
    // AppLayout's main element owns vertical scrolling, so keep the page header in view.
    const scrollContainer = toolbarRef.current?.closest("main");
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollContainer?.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
  };

  const goToPage = (page) => {
    const nextPage = Math.max(1, Math.min(page, totalPages));
    if (nextPage === visiblePage) return;

    updatePageUrl(nextPage);
    scrollToCatalogStart();
  };

  const selectSort = (sort) => {
    setActiveSort(sort);
    updatePageUrl(1);
  };

  const handleFeatured = () => selectSort("featured");
  const handleNewest = () => selectSort("newest");
  const handleMostPopular = () => selectSort("popular");
  const handleLowToHighPrice = () => selectSort("price-asc");
  const handleHighToLowPrice = () => selectSort("price-desc");
  const handleBiggestDiscount = () => selectSort("discount");

  const handleBookmarkToggle = function (nextWishlist, sneakerID) {
    setSneakers(
      filteredSneakers.map((item) =>
        item.id === sneakerID ? { ...item, wishlist: nextWishlist } : item,
      ),
    );
  };

  const sortButtonClass = (key) =>
    `shrink-0 px-3 py-2 text-xs sm:text-sm whitespace-nowrap transition-colors duration-150 hover:bg-(--color-surface-hover) cursor-pointer ${
      activeSort === key
        ? "bg-(--color-surface-card) text-(--color-text-primary) font-medium"
        : "text-(--color-text-secondary)"
    }`;

  return (
    <section className="mt-4 sm:mt-6 min-w-0 w-full pb-10">
      <button type="button" onClick={() => setEdgeOpen(true)} className="fixed right-3 top-20 z-40 grid size-11 place-items-center rounded-full border border-(--color-border)/70 bg-(--color-surface-secondary)/85 text-(--color-text-primary) shadow-xl backdrop-blur-lg md:hidden" aria-label={`Open shop controls, ${numFilters} filters active`}><SlidersHorizontal className="size-5" />{numFilters > 0 && <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-(--color-brand) text-[10px] text-white">{numFilters}</span>}</button>
      {edgeOpen && <button type="button" aria-label="Close shop controls" onClick={() => setEdgeOpen(false)} className="fixed inset-0 z-40 bg-transparent md:hidden" />}
      <aside ref={edgeRef} onClick={(event) => event.stopPropagation()} className="fixed right-3 top-20 z-50 flex max-h-[75vh] w-[min(230px,72vw)] flex-col overflow-y-auto rounded-[28px] border border-(--color-border)/70 bg-(--color-surface-secondary)/90 p-4 text-(--color-text-primary) shadow-2xl backdrop-blur-xl md:hidden" style={{ transform: "translateX(115%)", opacity: 0, visibility: "hidden", pointerEvents: "none" }}>
        <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">Shop controls</h2><button type="button" onClick={() => setEdgeOpen(false)} aria-label="Close"><X className="size-4" /></button></div>
        <p className="text-xs text-(--color-text-secondary)">Filters Applied ({edgeFilters.count})</p>
        {edgeFilters.count > 0 && <div className="mt-2 flex flex-wrap gap-1">{edgeFilters.filters.map((label, i) => <button key={`${label}-${i}`} type="button" onClick={() => edgeFilters.remove[i]?.()} className="rounded-full border border-(--color-border) px-2 py-1 text-[10px]">{label} ×</button>)}</div>}
        {edgeFilters.count > 0 && <button type="button" onClick={() => window.dispatchEvent(new Event("kickflow:clear-shop-filters"))} className="mt-2 self-start text-xs text-(--color-brand-hover)">Clear All</button>}
        <hr className="my-3 border-(--color-border)" /><p className="mb-2 text-xs font-semibold">Sort By</p>
        {[ ["featured","Featured",handleFeatured], ["newest","Newest",handleNewest], ["popular","Most Popular",handleMostPopular], ["price-asc","Price: Low to High",handleLowToHighPrice], ["discount","Biggest Discount",handleBiggestDiscount] ].map(([key,label,fn]) => <button key={key} type="button" onClick={fn} className={`rounded-lg px-2 py-2 text-left text-xs ${activeSort===key ? "bg-(--color-brand-subtle) text-(--color-brand-hover)" : "text-(--color-text-secondary)"}`}>{label}</button>)}
        <button type="button" onClick={() => { setEdgeOpen(false); window.dispatchEvent(new Event("kickflow:open-shop-filters")); }} className="mt-3 rounded-full bg-(--color-brand-subtle) px-3 py-2 text-xs font-semibold text-(--color-brand-hover)">All Filters</button>
      </aside>
      <div ref={toolbarRef} className="sticky top-4 z-30 isolate hidden w-full min-w-0 flex-wrap items-center justify-between gap-3 bg-(--color-background) before:pointer-events-none before:absolute before:-inset-x-5 before:-top-5 before:-bottom-1 before:-z-10 before:bg-(--color-background) before:backdrop-blur-md md:flex md:top-6 md:before:-top-[45px]">
        <div className="bg-(--color-surface-secondaryTwo)/45 border-[1.8px] border-(--color-border) px-4 py-2 rounded-md flex items-center justify-center text-sm text-(--color-text-secondary)">
          <p className="flex items-center gap-1.5">
            Filters Applied:{" "}
            <span className="font-semibold text-(--color-text-primary)">
              {numFilters}
            </span>
          </p>
        </div>

        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
          <div className="bg-(--color-surface-secondaryTwo)/45 border-[1.8px] border-(--color-border) px-3.5 py-2 rounded-md flex items-center justify-center text-sm text-(--color-text-secondary)">
            <p className="flex items-center gap-2 whitespace-nowrap">
              Sort By <ArrowDownUp className="size-4" />
            </p>
          </div>

          <div className="min-w-0 max-w-full bg-(--color-surface-secondaryTwo)/45 border-[1.8px] border-(--color-border) rounded-md flex flex-wrap items-center divide-x divide-(--color-border) overflow-hidden">
            <button
              type="button"
              onClick={handleFeatured}
              className={sortButtonClass("featured")}
            >
              Featured
            </button>
            <button
              type="button"
              onClick={handleNewest}
              className={sortButtonClass("newest")}
            >
              Newest
            </button>
            <button
              type="button"
              onClick={handleMostPopular}
              className={sortButtonClass("popular")}
            >
              Most Popular
            </button>
            <div className={sortButtonClass(activeSort.startsWith("price") ? activeSort : "")}>
              <DropdownMenu>
                <DropdownMenuTrigger
                  openOnHover
                  closeDelay={200}
                  className="cursor-pointer outline-none"
                >
                  Price
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="center"
                  className="rounded-sm border border-border bg-popover text-popover-foreground mt-2"
                >
                  <DropdownMenuItem
                    onClick={handleLowToHighPrice}
                    className="hover:rounded-sm hover:scale-105 transition-transform duration-200 cursor-pointer"
                  >
                    <TrendingUp color="var(--color-brand)" />
                    Low &rarr; High
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={handleHighToLowPrice}
                    className="hover:rounded-none hover:scale-105 transition-transform duration-200 cursor-pointer"
                  >
                    <TrendingDown color="var(--color-brand)" />
                    High &larr; Low
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <button
              type="button"
              onClick={handleBiggestDiscount}
              className={sortButtonClass("discount")}
            >
              Biggest Discount
            </button>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {isLoading ? (
        <div className="@container relative z-10 mt-8">
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 sm:gap-5 @3xl:grid-cols-3 @5xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col overflow-hidden rounded-xl border border-(--color-border) bg-(--color-surface-secondary)"
              >
                <Skeleton className="aspect-[4/3] w-full rounded-none bg-(--color-skeleton)" />
                <div className="flex flex-col gap-3 p-4 sm:p-5">
                  <Skeleton className="h-3 w-20 bg-(--color-skeleton-inner)" />
                  <Skeleton className="h-5 w-4/5 bg-(--color-skeleton-inner)" />
                  <Skeleton className="h-4 w-full bg-(--color-skeleton-inner)" />
                  <div className="mt-2 flex items-center justify-between pt-2">
                    <Skeleton className="h-6 w-24 bg-(--color-skeleton-inner)" />
                    <Skeleton className="h-5 w-12 bg-(--color-skeleton-inner)" />
                  </div>
                  <Skeleton className="h-10 w-full rounded-lg bg-(--color-skeleton-inner)" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : filteredSneakers.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-xl border border-(--color-border) bg-(--color-surface-secondary) px-6 py-16 text-center">
          <p className="text-lg font-semibold text-(--color-text-primary)">
            No sneakers found
          </p>
          <p className="mt-1.5 max-w-md text-sm text-(--color-text-muted)">
            Try adjusting or clearing your active sidebar filters to explore the full KickFlow collection.
          </p>
        </div>
      ) : (
        <div className="@container relative z-10 mt-8">
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 sm:gap-5 @3xl:grid-cols-3 @5xl:grid-cols-4">
            {paginatedProducts.map((sneaker, index) => (
              <SneakerCard
                key={sneaker.id}
                sneaker={sneaker}
                priority={index < 4}
                onBookmarkToggle={handleBookmarkToggle}
              />
            ))}
          </div>
        </div>
      )}

      {!isLoading && totalCount > 0 && (
        <nav
          aria-label="Sneaker pagination"
          className="mt-8 flex flex-col items-center justify-between gap-3 rounded-2xl border border-(--color-border)/70 bg-(--color-surface-secondary)/72 px-4 py-3 text-(--color-text-secondary) shadow-[0_18px_55px_-24px_var(--color-background)] backdrop-blur-md sm:flex-row"
        >
          <p aria-live="polite" className="text-xs sm:text-sm">
            Showing {firstVisibleItem}–{lastVisibleItem} of {totalCount}
          </p>

          <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              aria-label="Previous page"
              onClick={() => goToPage(visiblePage - 1)}
              disabled={visiblePage === 1}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-(--color-border)/70 bg-(--color-surface-secondary)/70 px-3 text-xs text-(--color-text-secondary) transition-colors hover:bg-(--color-surface-hover) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand) disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
              Previous
            </button>

            {visiblePages.flatMap((page, index) => {
              const previousPage = visiblePages[index - 1];
              const hasGap = previousPage !== undefined && page - previousPage > 1;

              return [
                ...(hasGap
                  ? [<span key={`ellipsis-${page}`} aria-hidden="true" className="px-1 text-xs text-(--color-text-muted)">…</span>]
                  : []),
                <button
                  key={`page-${page}`}
                  type="button"
                  aria-label={`Go to page ${page}`}
                  aria-current={visiblePage === page ? "page" : undefined}
                  onClick={() => goToPage(page)}
                  className={`grid size-9 shrink-0 place-items-center rounded-full border text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand) ${visiblePage === page
                    ? "border-(--color-brand) bg-(--color-brand-subtle) font-semibold text-(--color-brand-hover)"
                    : "border-(--color-border)/70 bg-(--color-surface-secondary)/70 text-(--color-text-secondary) hover:bg-(--color-surface-hover)"
                  }`}
                >
                  {page}
                </button>,
              ];
            })}

            <button
              type="button"
              aria-label="Next page"
              onClick={() => goToPage(visiblePage + 1)}
              disabled={visiblePage === totalPages}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-(--color-border)/70 bg-(--color-surface-secondary)/70 px-3 text-xs text-(--color-text-secondary) transition-colors hover:bg-(--color-surface-hover) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand) disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </nav>
      )}
    </section>
  );
};

export default Shop;
