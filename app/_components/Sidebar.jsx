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
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";

import { Skeleton } from "./UI/skeleton";
import SidebarShopAccordion from "./SidebarShopAccordion";
import SidebarShopAccordionSkeleton from "./SidebarShopAccordionSkeleton";
import { useSearchParams } from "next/navigation";
import { useShopStore } from "../_lib/Stores/shop-store";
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

const Sidebar = function ({ className = "", isCollapsed = false, isTransitioning = false, onToggleCollapse, mobileDrawer = false, onCloseMobileDrawer, mobileCloseButtonRef }) {
  const search = useSearchParams();
  const sidebarViewsRef = useRef(null);
  const expandedViewRef = useRef(null);
  const collapsedViewRef = useRef(null);
  const animationContextRef = useRef(null);
  const animationRef = useRef(null);
  const previousCollapsedRef = useRef(isCollapsed);
  const [initiallyCollapsed] = useState(isCollapsed);

  const [isLoading, setIsLoading] = useState(true);
  const [sneaker, setSneaker] = useState([]);
  const [accordionValue, setAccordionValue] = useState(["Brands", "Categories"]);

  const [priceBounds, setPriceBounds] = useState({ minPrice: 0, maxPrice: 20000 });
  const { minPrice, maxPrice } = priceBounds;
  const [priceRange, setPriceRange] = useState(() => [
    Number(search.get("min_price")) || 0,
    Number(search.get("max_price")) || 20000,
  ]);

  //Filtering
  const [selectedBrand, setSelectedBrand] = useState(() =>
    search.getAll(`brand`),
  );
  const [selectedCategory, setSelectedCategory] = useState(() =>
    search.getAll(`category`),
  );
  const [selectedColour, setSelectedColour] = useState(() =>
    search.getAll(`colour`),
  );
  const [selectedSize, setSelectedSize] = useState(() =>
    search.getAll(`size`).map((a) => +a),
  );

  const [selectedAvailability, setSelectedAvailability] = useState(() =>
    search.getAll(`stock`),
  );

  const [selectedSale, setSelectedSale] = useState(
    () => search.get(`sale`) ?? "",
  );

  const setSneakers = useShopStore((state) => state.setSneakers);
  const setStoreLoading = useShopStore((state) => state.setIsLoading);

  const urlQueryString = search.toString();
  // Page is handled by the shop client after filtering; exclude it from product refetches.
  const productFilterParams = new URLSearchParams(urlQueryString);
  productFilterParams.delete("page");
  const productFilterQueryString = productFilterParams.toString();
  const searchTerm = search.get("search") ?? "";
  const hasPriceFilter = search.has("min_price") || search.has("max_price");

  const pushFilterUrl = useCallback((overrides = {}) => {
    const next = {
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
    if (searchTerm) params.set("search", searchTerm);
    if (next.priceRange[0] !== minPrice || next.priceRange[1] !== maxPrice) {
      params.set("min_price", String(next.priceRange[0]));
      params.set("max_price", String(next.priceRange[1]));
    }
    if (next.selectedSale) params.set("sale", next.selectedSale);
    next.selectedBrand.forEach((value) => params.append("brand", value));
    next.selectedCategory.forEach((value) => params.append("category", value));
    next.selectedColour.forEach((value) => params.append("colour", value));
    next.selectedSize.forEach((value) => params.append("size", value));
    next.selectedAvailability.forEach((value) => params.append("stock", value));

    const query = params.toString();
    if (query !== urlQueryString) {
      // Rebuilding this filter query intentionally drops page so changed filters restart at page one.
      // Next syncs native history changes to useSearchParams without waiting for the accordion to mount.
      window.history.pushState(null, "", query ? `/shop?${query}` : "/shop");
    }
  }, [minPrice, maxPrice, priceRange, searchTerm, selectedAvailability, selectedBrand, selectedCategory, selectedColour, selectedSale, selectedSize, urlQueryString]);

  const updateFilterValue = (key, currentValue, setter, nextValue) => {
    const value = typeof nextValue === "function" ? nextValue(currentValue) : nextValue;
    setter(value);
    pushFilterUrl({ [key]: value });
  };
  const updatePriceRange = (nextRange) => updateFilterValue("priceRange", priceRange, setPriceRange, nextRange);
  const updateSelectedSale = (nextSale) => updateFilterValue("selectedSale", selectedSale, setSelectedSale, nextSale);
  const updateSelectedBrand = (nextBrands) => updateFilterValue("selectedBrand", selectedBrand, setSelectedBrand, nextBrands);
  const updateSelectedCategory = (nextCategories) => updateFilterValue("selectedCategory", selectedCategory, setSelectedCategory, nextCategories);
  const updateSelectedColour = (nextColours) => updateFilterValue("selectedColour", selectedColour, setSelectedColour, nextColours);
  const updateSelectedSize = (nextSizes) => updateFilterValue("selectedSize", selectedSize, setSelectedSize, nextSizes);
  const updateSelectedAvailability = (nextAvailability) => updateFilterValue("selectedAvailability", selectedAvailability, setSelectedAvailability, nextAvailability);

  useEffect(() => {
    const getProductsData = async function () {
      const res = await fetch(`/api/products`);

      const data = await res.json();

      setSneaker(data);
      const bounds = selectPriceRange(data);
      setPriceBounds(bounds);
      if (!hasPriceFilter) {
        setPriceRange([bounds.minPrice, bounds.maxPrice]);
      }
      if (!productFilterQueryString) setSneakers(data);
      setIsLoading(false);
    };

    const getFilteredProductsData = async function () {
      const res = await fetch(`/api/filteredProducts?${productFilterQueryString}`);

      const data = await res.json();

      setSneakers(data);
      setIsLoading(false);
    };
    setStoreLoading(true);
    if (productFilterQueryString) getFilteredProductsData();
    getProductsData();
  }, [hasPriceFilter, productFilterQueryString, setSneakers, setStoreLoading]);

  const brands = [...new Set(sneaker.map((a) => a.brand))];
  const categories = [...new Set(sneaker.map((a) => a.category))];
  const colour = [...new Set(sneaker.map((a) => a.color))];
  const sneakerSizes = sneaker
    .map((a) => a.size)
    .concat()
    .flat()
    .sort((a, b) => a - b);
  const size = [...new Set(sneakerSizes.map((a) => a))];
  const availability = [...new Set(sneaker.map((a) => a.stock))];

  const activeFilters = [
    ...selectedBrand.map((value) => ({ label: value, remove: () => updateSelectedBrand((items) => items.filter((item) => item !== value)) })),
    ...selectedCategory.map((value) => ({ label: value, remove: () => updateSelectedCategory((items) => items.filter((item) => item !== value)) })),
    ...selectedColour.map((value) => ({ label: value, remove: () => updateSelectedColour((items) => items.filter((item) => item !== value)) })),
    ...selectedSize.map((value) => ({ label: `Size ${value}`, remove: () => updateSelectedSize((items) => items.filter((item) => item !== value)) })),
    ...selectedAvailability.map((value) => ({ label: value, remove: () => updateSelectedAvailability((items) => items.filter((item) => item !== value)) })),
    ...(selectedSale && selectedSale !== "All" ? [{ label: selectedSale, remove: () => updateSelectedSale("") }] : []),
    ...(priceRange[0] > minPrice || priceRange[1] < maxPrice ? [{ label: `R ${priceRange[0].toLocaleString("en-ZA")}–${priceRange[1].toLocaleString("en-ZA")}`, remove: () => updatePriceRange([minPrice, maxPrice]) }] : []),
  ];

  useEffect(() => {
    if (!mobileDrawer) return;
    window.dispatchEvent(new CustomEvent("kickflow:shop-filter-state", {
      detail: { filters: activeFilters.map(({ label }) => label), remove: activeFilters.map(({ remove }) => remove), count: activeFilters.length },
    }));
  }, [mobileDrawer, selectedBrand, selectedCategory, selectedColour, selectedSize, selectedAvailability, selectedSale, priceRange, minPrice, maxPrice]);

  const singleOpenSections = ["Colour", "Size", "Price", "Availability", "Sale"];
  const handleAccordionChange = (nextValue) => {
    const openSingleSections = nextValue.filter((value) => singleOpenSections.includes(value));
    if (openSingleSections.length <= 1) {
      setAccordionValue(nextValue);
      return;
    }
    const newlyOpened = openSingleSections.find((value) => !accordionValue.includes(value));
    const activeSection = newlyOpened ?? openSingleSections.at(-1);
    setAccordionValue([
      ...nextValue.filter((value) => !singleOpenSections.includes(value)),
      activeSection,
    ]);
  };

  const openQuickFilter = (section) => {
    setAccordionValue((current) => {
      if (section === "Brands" || section === "Categories") {
        return current.includes(section) ? current : [...current, section];
      }
      return [...current.filter((value) => !singleOpenSections.includes(value)), section];
    });
    onToggleCollapse();
  };

  useLayoutEffect(() => {
    const context = gsap.context(() => {}, sidebarViewsRef);
    animationContextRef.current = context;
    const initialCollapsed = previousCollapsedRef.current;
    gsap.set(expandedViewRef.current, {
      autoAlpha: initialCollapsed ? 0 : 1,
      pointerEvents: initialCollapsed ? "none" : "auto",
    });
    gsap.set(collapsedViewRef.current, {
      autoAlpha: initialCollapsed ? 1 : 0,
      pointerEvents: initialCollapsed ? "auto" : "none",
    });
    return () => {
      animationRef.current?.kill();
      context.revert();
      animationContextRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (previousCollapsedRef.current === isCollapsed) return;
    previousCollapsedRef.current = isCollapsed;
    const expandedView = expandedViewRef.current;
    const collapsedView = collapsedViewRef.current;
    const context = animationContextRef.current;
    if (!expandedView || !collapsedView || !context) return;

    context.add(() => {
      animationRef.current?.kill();
      gsap.killTweensOf([expandedView, collapsedView]);
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduceMotion) {
        gsap.set(expandedView, { autoAlpha: isCollapsed ? 0 : 1, x: 0, pointerEvents: isCollapsed ? "none" : "auto" });
        gsap.set(collapsedView, { autoAlpha: isCollapsed ? 1 : 0, scale: 1, x: 0, pointerEvents: isCollapsed ? "auto" : "none" });
        return;
      }

      const timeline = gsap.timeline({ defaults: { overwrite: "auto" } });
      if (isCollapsed) {
        gsap.set(expandedView, { pointerEvents: "none" });
        gsap.set(collapsedView, { pointerEvents: "auto" });
        timeline
          .to(expandedView, { autoAlpha: 0, x: -10, duration: 0.18, ease: "power2.inOut" }, 0)
          .fromTo(collapsedView, { autoAlpha: 0, scale: 0.96, x: -4 }, { autoAlpha: 1, scale: 1, x: 0, duration: 0.2, ease: "power2.out" }, 0.08);
      } else {
        gsap.set(expandedView, { pointerEvents: "auto" });
        gsap.set(collapsedView, { pointerEvents: "none" });
        timeline
          .to(collapsedView, { autoAlpha: 0, scale: 0.96, x: -4, duration: 0.14, ease: "power2.in" }, 0)
          .fromTo(expandedView, { autoAlpha: 0, x: -10 }, { autoAlpha: 1, x: 0, duration: 0.22, ease: "power2.out" }, 0.1);
      }
      animationRef.current = timeline;
    });
  }, [isCollapsed]);

  const handleClearFilters = useCallback(function () {
    setSelectedSale("");
    setSelectedBrand([]);
    setSelectedCategory([]);
    setSelectedColour([]);
    setSelectedSize([]);
    setSelectedAvailability([]);
    const nextPriceRange = [minPrice, maxPrice];
    setPriceRange(nextPriceRange);
    pushFilterUrl({
      priceRange: nextPriceRange,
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

  const asideLayoutClass = mobileDrawer
    ? "flex h-full w-full min-h-0 flex-col overflow-hidden rounded-t-3xl rounded-b-none border border-(--color-border)/70 bg-(--color-surface-secondary)/95 pb-[env(safe-area-inset-bottom)] shadow-[0_18px_55px_-24px_var(--color-background)] backdrop-blur-md"
    : "my-4 ml-4 flex h-[calc(100%-2rem)] w-[calc(100%-1rem)] min-h-0 shrink-0 flex-col overflow-hidden rounded-3xl border border-(--color-border)/70 bg-(--color-surface-secondary)/72 shadow-[0_18px_55px_-24px_var(--color-background)] backdrop-blur-md";

  return (
    // Match the desktop navbar's shared, translucent glass surface.
    <aside
      className={`${asideLayoutClass} ${className}`}
    >
      <div ref={sidebarViewsRef} className="relative min-h-0 flex-1 overflow-hidden">
        <div ref={collapsedViewRef} aria-hidden={!isCollapsed} inert={!isCollapsed ? true : undefined} style={initiallyCollapsed ? undefined : { visibility: "hidden", opacity: 0, pointerEvents: "none" }} className="absolute inset-0 flex flex-col items-center gap-3 px-2 py-3 text-(--color-text-primary)">
          {/* Reuse the exact logo asset displayed by the home page header. */}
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
            <span className="text-lg font-semibold leading-none">{isLoading ? "—" : sneaker.length}</span>
            <span className="mt-1 text-[10px] text-(--color-text-muted)">Pairs</span>
          </div>

          <nav aria-label="Quick filters" className="flex flex-1 flex-col items-center gap-2 pt-1">
            {quickFilters.map(({ label, Icon }) => (
              <button
                key={label}
                type="button"
                disabled={isTransitioning}
                title={label}
                aria-label={`Expand sidebar and open ${label} filters`}
                onClick={() => {
                  openQuickFilter(label);
                }}
                className={`grid size-10 place-items-center rounded-xl transition ${accordionValue.includes(label) ? "bg-(--color-brand-subtle) text-(--color-brand-hover)" : "text-(--color-text-secondary) hover:bg-(--color-surface-hover) hover:text-(--color-text-primary)"} focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)`}
              >
                <Icon aria-hidden="true" className="size-5" />
              </button>
            ))}
          </nav>
        </div>
        <div ref={expandedViewRef} aria-hidden={isCollapsed} inert={isCollapsed ? true : undefined} style={initiallyCollapsed ? { visibility: "hidden", opacity: 0, pointerEvents: "none" } : undefined} className={`absolute inset-0 flex flex-col ${mobileDrawer ? "min-w-0" : "min-w-[284px]"}`}>
          <header className={`flex shrink-0 items-center justify-between px-4 pb-2 ${mobileDrawer ? "pt-3" : "pt-4"}`}>
            {mobileDrawer ? (
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 place-items-center rounded-xl bg-(--color-brand-subtle) text-(--color-brand-hover)" aria-hidden="true"><ArrowDownWideNarrow className="size-4" /></span>
                <div><p className="text-sm font-semibold text-(--color-text-primary)">Filters</p><p className="text-xs text-(--color-text-muted)">Refine your sneaker search</p></div>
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
            <section className="mx-4 mt-2 shrink-0 rounded-2xl border border-(--color-brand)/30 bg-(--color-surface-secondary)/75 px-4 py-4" aria-label="Inventory summary">
              <p className="text-center text-[10px] font-medium tracking-[0.24em] text-(--color-text-muted)">INVENTORY</p>
              <div className="mt-4 grid grid-cols-2 divide-x divide-(--color-border) text-center">
                <div className="px-2"><p className="text-2xl font-semibold leading-none text-(--color-text-primary)">{sneaker.length}</p><p className="mt-2 text-[11px] leading-tight text-(--color-text-muted)">Sneakers Available</p></div>
                {/* Product and Order records do not store returns, so keep this metric unavailable. */}
                <div className="px-2" aria-label="Returned units are not recorded in the current product and order data"><p className="text-2xl font-semibold leading-none text-(--color-text-muted)">—</p><p className="mt-2 text-[11px] leading-tight text-(--color-text-muted)">Returned Units</p></div>
              </div>
            </section>
          )}

          <div className="mt-5 flex shrink-0 items-center justify-between px-4">
            <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-(--color-text-primary)">FILTERS <ArrowDownWideNarrow aria-hidden="true" className="size-4 text-(--color-text-muted)" /></p>
            <button type="button" onClick={handleClearFilters} className="text-xs text-(--color-text-muted) transition hover:text-(--color-text-primary)">Clear all</button>
          </div>
          {activeFilters.length > 0 && <div className="mx-4 mt-3 flex shrink-0 flex-wrap gap-2" aria-label="Active filters">{activeFilters.map((filter, index) => <button type="button" key={`${filter.label}-${index}`} onClick={filter.remove} aria-label={`Remove ${filter.label} filter`} className="inline-flex max-w-full items-center gap-1 rounded-full border border-(--color-border) bg-(--color-surface-secondary)/75 px-2.5 py-1.5 text-[11px] text-(--color-text-secondary) transition hover:border-(--color-brand-hover)"><span className="max-w-36 truncate">{filter.label}</span><X aria-hidden="true" className="size-3 shrink-0 text-(--color-text-muted)" /></button>)}</div>}

          <div id="sidebar-content" className="custom-scrollbar flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain px-3 pb-3">
            <div className="mx-auto w-full max-w-[360px]">
              {isLoading ? <SidebarShopAccordionSkeleton /> : (
                <SidebarShopAccordion
                  brands={brands} colour={colour} categories={categories} size={size}
                  priceRange={priceRange} onPriceRange={updatePriceRange} minPrice={minPrice} maxPrice={maxPrice}
                  availability={availability} setSelectedSale={updateSelectedSale} setSelectedBrand={updateSelectedBrand}
                  setSelectedCategory={updateSelectedCategory} setSelectedColour={updateSelectedColour} setSelectedSize={updateSelectedSize}
                  setSelectedAvailability={updateSelectedAvailability} selectedSale={selectedSale} selectedBrand={selectedBrand}
                  selectedCategory={selectedCategory} selectedColour={selectedColour} selectedSize={selectedSize}
                  selectedAvailability={selectedAvailability}
                  accordionValue={accordionValue} onAccordionChange={handleAccordionChange}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
export default Sidebar;
