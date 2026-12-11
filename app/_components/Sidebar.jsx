"use client";
import {
  ArrowDownWideNarrow,
  CheckCircle2,
  CircleDollarSign,
  Layers,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Percent,
  Ruler,
  Tag,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import KickFlowLogoDark from "../../public/KICKFLOW DARK MODE LOGO.png";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Skeleton } from "./UI/skeleton";
import SidebarShopAccordion from "./SidebarShopAccordion";
import SidebarShopAccordionSkeleton from "./SidebarShopAccordionSkeleton";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getShopPaginationRange,
  useShopStore,
} from "../_lib/Stores/shop-store";
import { selectPriceRange } from "../_lib/selectPriceRange";

const quickFilters = [
  { label: "Brands", Icon: Tag },
  { label: "Categories", Icon: Layers },
  { label: "Colour", Icon: Palette },
  { label: "Size", Icon: Ruler },
  { label: "Price", Icon: CircleDollarSign },
  { label: "Availability", Icon: CheckCircle2 },
  { label: "Sale", Icon: Percent },
];

const singleOpenSections = ["Colour", "Size", "Price", "Availability", "Sale"];

const formatUkSize = (value) => `UK${String(value).trim().replace(/^uk\s*/i, "")}`;

const Sidebar = memo(function Sidebar({
  className = "",
  isCollapsed = false,
  onToggleCollapse,
  onCollapseTransitionEnd,
  mobileDrawer = false,
  onCloseMobileDrawer,
  mobileCloseButtonRef,
}) {
  const router = useRouter();
  const search = useSearchParams();
  const allSneakersRef = useRef(null);

  const [isLoading, setIsLoading] = useState(true);
  const [sneaker, setSneaker] = useState([]);
  const [accordionValue, setAccordionValue] = useState(["Brands", "Categories"]);

  const [priceBounds, setPriceBounds] = useState({ minPrice: 0, maxPrice: 20000 });
  const { minPrice, maxPrice } = priceBounds;

  const filteredSneakers = useShopStore((state) => state.sneakers);
  const isStoreLoading = useShopStore((state) => state.isLoading);
  const setSneakers = useShopStore((state) => state.setSneakers);
  const setStoreLoading = useShopStore((state) => state.setIsLoading);

  const urlQueryString = search.toString();
  const pageParam = search.get("page");
  const returnedPagination = useMemo(
    () => getShopPaginationRange(filteredSneakers.length, pageParam),
    [filteredSneakers.length, pageParam],
  );

  // Derive active filter selections directly from URL searchParams (single source of truth)
  // so adding, removing, or clearing filters never drifts out of sync with the URL.
  const {
    searchTerm,
    selectedBrand,
    selectedCategory,
    selectedColour,
    selectedSize,
    selectedAvailability,
    selectedSale,
    priceRange,
    productFilterQueryString,
  } = useMemo(() => {
    const params = new URLSearchParams(urlQueryString);
    const parsedMin = params.has("min_price") ? Number(params.get("min_price")) : minPrice;
    const parsedMax = params.has("max_price") ? Number(params.get("max_price")) : maxPrice;

    const filterParams = new URLSearchParams(urlQueryString);
    filterParams.delete("page");

    return {
      searchTerm: params.get("search") ?? "",
      selectedBrand: params.getAll("brand"),
      selectedCategory: params.getAll("category"),
      selectedColour: params.getAll("colour"),
      selectedSize: params.getAll("size").map((value) => Number(value)).filter(Number.isFinite),
      selectedAvailability: params.getAll("stock"),
      selectedSale: params.get("sale") ?? "",
      priceRange: [
        Number.isFinite(parsedMin) ? parsedMin : minPrice,
        Number.isFinite(parsedMax) ? parsedMax : maxPrice,
      ],
      productFilterQueryString: filterParams.toString(),
    };
  }, [urlQueryString, minPrice, maxPrice]);

  const pushFilterUrl = useCallback((overrides = {}) => {
    const next = {
      searchTerm,
      priceRange,
      selectedSale,
      selectedBrand,
      selectedCategory,
      selectedColour,
      selectedSize,
      selectedAvailability,
      ...overrides,
    };
    const params = new URLSearchParams();
    if (next.searchTerm) params.set("search", next.searchTerm);
    if (next.priceRange[0] > minPrice || next.priceRange[1] < maxPrice) {
      params.set("min_price", String(next.priceRange[0]));
      params.set("max_price", String(next.priceRange[1]));
    }
    if (next.selectedSale) params.set("sale", next.selectedSale);
    next.selectedBrand.forEach((value) => params.append("brand", value));
    next.selectedCategory.forEach((value) => params.append("category", value));
    next.selectedColour.forEach((value) => params.append("colour", value));
    next.selectedSize.forEach((value) => params.append("size", String(value)));
    next.selectedAvailability.forEach((value) => params.append("stock", value));

    const query = params.toString();
    const browserQuery = typeof window !== "undefined"
      ? window.location.search.replace(/^\?/, "")
      : urlQueryString;
    if (query !== urlQueryString || query !== browserQuery) {
      // Rebuilding this filter query drops page so changed filters restart at page one.
      // Use Next.js router.replace so URL bar and useSearchParams stay strictly synchronized.
      router.replace(query ? `/shop?${query}` : "/shop", { scroll: false });
    }
  }, [minPrice, maxPrice, priceRange, router, searchTerm, selectedAvailability, selectedBrand, selectedCategory, selectedColour, selectedSale, selectedSize, urlQueryString]);

  const updateFilterValue = useCallback((key, currentValue, nextValue) => {
    const value = typeof nextValue === "function" ? nextValue(currentValue) : nextValue;
    pushFilterUrl({ [key]: value });
  }, [pushFilterUrl]);
  const updatePriceRange = useCallback((nextRange) => updateFilterValue("priceRange", priceRange, nextRange), [priceRange, updateFilterValue]);
  const updateSelectedSale = useCallback((nextSale) => updateFilterValue("selectedSale", selectedSale, nextSale), [selectedSale, updateFilterValue]);
  const updateSelectedBrand = useCallback((nextBrands) => updateFilterValue("selectedBrand", selectedBrand, nextBrands), [selectedBrand, updateFilterValue]);
  const updateSelectedCategory = useCallback((nextCategories) => updateFilterValue("selectedCategory", selectedCategory, nextCategories), [selectedCategory, updateFilterValue]);
  const updateSelectedColour = useCallback((nextColours) => updateFilterValue("selectedColour", selectedColour, nextColours), [selectedColour, updateFilterValue]);
  const updateSelectedSize = useCallback((nextSizes) => updateFilterValue("selectedSize", selectedSize, nextSizes), [selectedSize, updateFilterValue]);
  const updateSelectedAvailability = useCallback((nextAvailability) => updateFilterValue("selectedAvailability", selectedAvailability, nextAvailability), [selectedAvailability, updateFilterValue]);

  // Load the full catalogue once on mount to populate sidebar facets and price bounds.
  useEffect(() => {
    const controller = new AbortController();
    const loadCatalogueFacets = async () => {
      try {
        const res = await fetch("/api/products", { signal: controller.signal });
        if (!res.ok) throw new Error("Failed to fetch products");
        const data = await res.json();
        if (controller.signal.aborted) return;
        allSneakersRef.current = data;
        setSneaker(data);
        setPriceBounds(selectPriceRange(data));
        const currentParams = new URLSearchParams(window.location.search);
        currentParams.delete("page");
        if (!currentParams.toString()) {
          setSneakers(data);
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Failed to load shop catalogue facets", error);
          setStoreLoading(false);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    loadCatalogueFacets();
    return () => controller.abort();
  }, [setSneakers, setStoreLoading]);

  // Load visible shop listings whenever active filter query params change, cancelling stale requests.
  useEffect(() => {
    if (!productFilterQueryString) {
      if (allSneakersRef.current) {
        setSneakers(allSneakersRef.current);
      }
      return undefined;
    }

    const controller = new AbortController();
    const loadFilteredProducts = async () => {
      setStoreLoading(true);
      try {
        const res = await fetch(`/api/filteredProducts?${productFilterQueryString}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Failed to fetch filtered products");
        const data = await res.json();
        if (!controller.signal.aborted) {
          setSneakers(data);
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Failed to load filtered sneakers", error);
          setStoreLoading(false);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    loadFilteredProducts();
    return () => controller.abort();
  }, [productFilterQueryString, setSneakers, setStoreLoading]);

  // Memoize facet arrays so sidebar open/close toggles do not force SidebarShopAccordion re-renders.
  const { brands, categories, colour, size, availability } = useMemo(() => {
    const sneakerSizes = sneaker
      .flatMap((item) => (Array.isArray(item.size) ? item.size : []))
      .sort((a, b) => a - b);

    const sneakerColours = sneaker
      .flatMap((item) =>
        Array.isArray(item.colorways) && item.colorways.length > 0
          ? item.colorways.map((cw) => cw.color || cw.name)
          : [item.color],
      )
      .filter(Boolean);

    return {
      brands: [...new Set(sneaker.map((a) => a.brand).filter(Boolean))],
      categories: [...new Set(sneaker.map((a) => a.category).filter(Boolean))],
      colour: [...new Set(sneakerColours)],
      size: [...new Set(sneakerSizes)],
      availability: [...new Set(sneaker.map((a) => a.stock).filter(Boolean))],
    };
  }, [sneaker]);

  const activeFilters = useMemo(() => [
    ...(searchTerm ? [{ label: `Search: ${searchTerm}`, remove: () => pushFilterUrl({ searchTerm: "" }) }] : []),
    ...selectedBrand.map((value) => ({ label: value, remove: () => updateSelectedBrand((items) => items.filter((item) => item !== value)) })),
    ...selectedCategory.map((value) => ({ label: value, remove: () => updateSelectedCategory((items) => items.filter((item) => item !== value)) })),
    ...selectedColour.map((value) => ({ label: value, remove: () => updateSelectedColour((items) => items.filter((item) => item !== value)) })),
    ...selectedSize.map((value) => ({ label: formatUkSize(value), remove: () => updateSelectedSize((items) => items.filter((item) => item !== value)) })),
    ...selectedAvailability.map((value) => ({ label: value, remove: () => updateSelectedAvailability((items) => items.filter((item) => item !== value)) })),
    ...(selectedSale && selectedSale !== "All" ? [{ label: selectedSale, remove: () => updateSelectedSale("") }] : []),
    ...(priceRange[0] > minPrice || priceRange[1] < maxPrice ? [{ label: `R ${priceRange[0].toLocaleString("en-ZA")}–${priceRange[1].toLocaleString("en-ZA")}`, remove: () => updatePriceRange([minPrice, maxPrice]) }] : []),
  ], [
    searchTerm,
    selectedBrand,
    selectedCategory,
    selectedColour,
    selectedSize,
    selectedAvailability,
    selectedSale,
    priceRange,
    minPrice,
    maxPrice,
    pushFilterUrl,
    updateSelectedBrand,
    updateSelectedCategory,
    updateSelectedColour,
    updateSelectedSize,
    updateSelectedAvailability,
    updateSelectedSale,
    updatePriceRange,
  ]);

  useEffect(() => {
    if (!mobileDrawer) return;
    window.dispatchEvent(new CustomEvent("kickflow:shop-filter-state", {
      detail: { filters: activeFilters.map(({ label }) => label), remove: activeFilters.map(({ remove }) => remove), count: activeFilters.length },
    }));
  }, [mobileDrawer, activeFilters]);

  const handleAccordionChange = useCallback((nextValue) => {
    setAccordionValue((current) => {
      const openSingleSections = nextValue.filter((value) => singleOpenSections.includes(value));
      if (openSingleSections.length <= 1) {
        return nextValue;
      }
      const newlyOpened = openSingleSections.find((value) => !current.includes(value));
      const activeSection = newlyOpened ?? openSingleSections.at(-1);
      return [
        ...nextValue.filter((value) => !singleOpenSections.includes(value)),
        activeSection,
      ];
    });
  }, []);

  const openQuickFilter = useCallback((section) => {
    setAccordionValue((current) => {
      if (section === "Brands" || section === "Categories") {
        return current.includes(section) ? current : [...current, section];
      }
      return [...current.filter((value) => !singleOpenSections.includes(value)), section];
    });
    onToggleCollapse?.();
  }, [onToggleCollapse]);

  const handleClearFilters = useCallback(function () {
    pushFilterUrl({
      searchTerm: "",
      priceRange: [minPrice, maxPrice],
      selectedSale: "",
      selectedBrand: [],
      selectedCategory: [],
      selectedColour: [],
      selectedSize: [],
      selectedAvailability: [],
    });
  }, [maxPrice, minPrice, pushFilterUrl]);

  useEffect(() => {
    if (!mobileDrawer) return undefined;
    const clearFiltersFromMobileSummary = () => handleClearFilters();
    window.addEventListener("kickflow:clear-shop-filters", clearFiltersFromMobileSummary);
    return () => window.removeEventListener("kickflow:clear-shop-filters", clearFiltersFromMobileSummary);
  }, [handleClearFilters, mobileDrawer]);

  const expandedContent = (
    <>
      <header className={`flex shrink-0 items-center justify-between px-4 pb-2 ${mobileDrawer ? "pt-3" : "pt-4"}`}>
        {mobileDrawer ? (
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-(--color-brand-subtle) text-(--color-brand-hover)" aria-hidden="true">
              <ArrowDownWideNarrow className="size-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-(--color-text-primary)">Filters</p>
              <p className="text-xs text-(--color-text-muted)">Refine your sneaker search</p>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-3">
            {/* Keep the sidebar branding identical to the home page logo. */}
            <Link href="/" aria-label="KickFlow home" className="flex min-w-0 items-center">
              <span className="relative h-14 w-40 overflow-hidden" aria-hidden="true">
                <Image src={KickFlowLogoDark} alt="" width={233} height={233} className="absolute left-1/2 top-1/2 size-40 max-w-none -translate-x-1/2 -translate-y-1/2" priority />
              </span>
            </Link>
          </div>
        )}
        {mobileDrawer ? (
          <button
            type="button"
            ref={mobileCloseButtonRef}
            onClick={onCloseMobileDrawer}
            aria-label="Close filters"
            className="grid size-10 shrink-0 place-items-center rounded-full border border-(--color-border) text-(--color-text-secondary) hover:bg-(--color-surface-hover) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            aria-expanded="true"
            aria-controls="sidebar-content"
            title="Collapse sidebar"
            className="grid size-9 shrink-0 place-items-center rounded-full text-(--color-text-muted) transition hover:bg-(--color-surface-hover) hover:text-(--color-brand-hover) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
          >
            <PanelLeftClose aria-hidden="true" className="size-4" />
          </button>
        )}
      </header>

      {isLoading ? (
        <Skeleton className="mx-4 my-3 h-28 shrink-0 rounded-2xl bg-(--color-skeleton)" />
      ) : (
        <section className="mx-4 mt-2 shrink-0 rounded-2xl border border-(--color-brand)/30 bg-(--color-surface-secondary)/75 px-3 py-4" aria-label="Inventory summary">
          <p className="text-center text-[10px] font-medium tracking-[0.24em] text-(--color-text-muted)">INVENTORY</p>
          <div className="mt-4 grid grid-cols-2 divide-x divide-(--color-border) text-center">
            <div className="flex flex-col items-center justify-between px-1.5">
              <p className="flex min-h-6 items-center text-2xl font-semibold leading-none tabular-nums text-(--color-text-primary)">{sneaker.length}</p>
              <p className="mt-2 text-[11px] leading-tight text-(--color-text-muted)">Sneakers Available</p>
            </div>
            <div className="flex flex-col items-center justify-between px-1.5" aria-label={`${returnedPagination.displayedCount} returned units`}>
              <p className="flex min-h-6 items-center text-2xl font-semibold leading-none tabular-nums text-(--color-text-primary)">
                {isStoreLoading ? "—" : returnedPagination.displayedCount}
              </p>
              <p className="mt-2 text-[11px] leading-tight text-(--color-text-muted)">Returned Units</p>
            </div>
          </div>
        </section>
      )}

      <div className="mt-5 flex shrink-0 items-center justify-between px-4">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-(--color-text-primary)">
          FILTERS <ArrowDownWideNarrow aria-hidden="true" className="size-4 text-(--color-text-muted)" />
        </p>
        <button type="button" onClick={handleClearFilters} className="text-xs text-(--color-text-muted) transition hover:text-(--color-text-primary)">Clear all</button>
      </div>

      {activeFilters.length > 0 && (
        <div className="mx-4 mt-3 flex shrink-0 flex-wrap gap-2" aria-label="Active filters">
          {activeFilters.map((filter, index) => (
            <button
              type="button"
              key={`${filter.label}-${index}`}
              onClick={filter.remove}
              aria-label={`Remove ${filter.label} filter`}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-(--color-border) bg-(--color-surface-secondary)/75 px-2.5 py-1.5 text-[11px] text-(--color-text-secondary) transition hover:border-(--color-brand-hover)"
            >
              <span className="max-w-36 truncate">{filter.label}</span>
              <X aria-hidden="true" className="size-3 shrink-0 text-(--color-text-muted)" />
            </button>
          ))}
        </div>
      )}

      <div id="sidebar-content" className="custom-scrollbar flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain px-3 pb-3">
        <div className="mx-auto w-full max-w-[360px]">
          {isLoading ? <SidebarShopAccordionSkeleton /> : (
            <SidebarShopAccordion
              brands={brands}
              colour={colour}
              categories={categories}
              size={size}
              priceRange={priceRange}
              onPriceRange={updatePriceRange}
              minPrice={minPrice}
              maxPrice={maxPrice}
              availability={availability}
              setSelectedSale={updateSelectedSale}
              setSelectedBrand={updateSelectedBrand}
              setSelectedCategory={updateSelectedCategory}
              setSelectedColour={updateSelectedColour}
              setSelectedSize={updateSelectedSize}
              setSelectedAvailability={updateSelectedAvailability}
              selectedSale={selectedSale}
              selectedBrand={selectedBrand}
              selectedCategory={selectedCategory}
              selectedColour={selectedColour}
              selectedSize={selectedSize}
              selectedAvailability={selectedAvailability}
              accordionValue={accordionValue}
              onAccordionChange={handleAccordionChange}
            />
          )}
        </div>
      </div>
    </>
  );

  if (mobileDrawer) {
    // Solid opaque surface + CSS containment avoids expensive per-frame backdrop-blur recalculations while sliding closed.
    return (
      <aside className={`flex h-full w-full min-h-0 flex-col overflow-hidden rounded-t-3xl rounded-b-none border border-(--color-border)/70 bg-[#1c1c20] pb-[env(safe-area-inset-bottom)] shadow-[0_18px_55px_-24px_var(--color-background)] [contain:layout_style_paint] ${className}`}>
        {expandedContent}
      </aside>
    );
  }

  return (
    <div className={`pointer-events-none relative h-full w-full ${className}`}>
      {/* GPU-composited collapsed rail (transform/translate3d + opacity only, zero layout animation) */}
      <aside
        aria-label="Collapsed filters rail"
        aria-hidden={!isCollapsed}
        inert={!isCollapsed ? true : undefined}
        className={`absolute inset-y-0 left-0 my-4 ml-4 flex h-[calc(100%-2rem)] w-[76px] flex-col items-center gap-3 overflow-hidden rounded-3xl border border-(--color-border)/70 bg-[#1c1c20]/96 px-2 py-3 text-(--color-text-primary) shadow-[0_18px_55px_-24px_var(--color-background)] transition-[transform,opacity] duration-180 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[transform,opacity] [contain:layout_style_paint] motion-reduce:transition-none ${
          isCollapsed
            ? "pointer-events-auto opacity-100 [transform:translate3d(0,0,0)]"
            : "pointer-events-none opacity-0 [transform:translate3d(-16px,0,0)]"
        }`}
      >
        <Link href="/" aria-label="KickFlow home" className="relative grid h-12 w-14 shrink-0 place-items-center overflow-hidden">
          <Image src={KickFlowLogoDark} alt="KickFlow" width={233} height={233} className="absolute left-1/2 top-1/2 size-14 max-w-none -translate-x-1/2 -translate-y-1/2" priority />
        </Link>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Expand sidebar"
          aria-expanded="false"
          title="Expand sidebar"
          className="grid size-10 place-items-center rounded-xl text-(--color-text-secondary) transition hover:bg-(--color-surface-hover) hover:text-(--color-text-primary) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)"
        >
          <PanelLeftOpen aria-hidden="true" className="size-5" />
        </button>

        <div className="relative grid w-full place-items-center rounded-2xl border border-(--color-border) bg-(--color-surface-secondary)/75 px-1 py-3 text-center" aria-label={`${sneaker.length} sneaker pairs available`}>
          {activeFilters.length > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-(--color-brand)" aria-label="Filters active" />}
          <span className="text-lg font-semibold leading-none tabular-nums">{isLoading ? "—" : sneaker.length}</span>
          <span className="mt-1 text-[10px] text-(--color-text-muted)">Pairs</span>
        </div>

        <nav aria-label="Quick filters" className="flex flex-1 flex-col items-center gap-2 pt-1">
          {quickFilters.map(({ label, Icon }) => (
            <button
              key={label}
              type="button"
              title={label}
              aria-label={`Expand sidebar and open ${label} filters`}
              onClick={() => openQuickFilter(label)}
              className={`grid size-10 place-items-center rounded-xl transition ${accordionValue.includes(label) ? "bg-(--color-brand-subtle) text-(--color-brand-hover)" : "text-(--color-text-secondary) hover:bg-(--color-surface-hover) hover:text-(--color-text-primary)"} focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)`}
            >
              <Icon aria-hidden="true" className="size-5" />
            </button>
          ))}
        </nav>
      </aside>

      {/* GPU-composited expanded sidebar (transform/translate3d + opacity only, immediate pointer-events release on close) */}
      <aside
        aria-label="Shop filters"
        aria-hidden={isCollapsed}
        inert={isCollapsed ? true : undefined}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget && event.propertyName === "transform") {
            onCollapseTransitionEnd?.();
          }
        }}
        className={`absolute inset-y-0 left-0 my-4 ml-4 flex h-[calc(100%-2rem)] w-[284px] flex-col overflow-hidden rounded-3xl border border-(--color-border)/70 bg-[#1c1c20]/96 shadow-[0_18px_55px_-24px_var(--color-background)] transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[transform,opacity] [contain:layout_style_paint] motion-reduce:transition-none ${
          isCollapsed
            ? "pointer-events-none opacity-0 [transform:translate3d(-100%,0,0)]"
            : "pointer-events-auto opacity-100 [transform:translate3d(0,0,0)]"
        }`}
      >
        {expandedContent}
      </aside>
    </div>
  );
});

export default Sidebar;
