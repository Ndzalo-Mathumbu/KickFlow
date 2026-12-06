"use client";
import Image from "next/image";
import { KickflowDarkModeIcon } from "../_lib/helper";
import { ArrowDownWideNarrow, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Skeleton } from "./UI/skeleton";
import SidebarShopAccordion from "./SidebarShopAccordion";
import SidebarShopAccordionSkeleton from "./SidebarShopAccordionSkeleton";
import { useRouter, useSearchParams } from "next/navigation";
import { useShopStore } from "../_lib/Stores/shop-store";

const Sidebar = function ({ className = "", isCollapsed = false, isTransitioning = false, onToggleCollapse }) {
  const search = useSearchParams();

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingKickFlowIcon, setIsLoadingKickFlowIcon] = useState(true);
  const [sneaker, setSneaker] = useState([]);

  const minPrice = 0;
  const maxPrice = 20000;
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

  const router = useRouter();
  const urlQueryString = search.toString();

  useEffect(() => {
    if (KickflowDarkModeIcon) {
      setIsLoadingKickFlowIcon(false);
    }

    const getProductsData = async function () {
      const res = await fetch(`/api/products`);

      const data = await res.json();

      setSneaker(data);
      if (!urlQueryString) setSneakers(data);
      setIsLoading(false);
    };

    const getFilteredProductsData = async function () {
      const res = await fetch(`/api/filteredProducts?${urlQueryString}`);

      const data = await res.json();

      setSneakers(data);
      setIsLoading(false);
    };
    setStoreLoading(true);
    if (urlQueryString) getFilteredProductsData();
    getProductsData();
  }, [urlQueryString, setSneakers, setStoreLoading]);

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
    ...selectedBrand.map((value) => ({ label: value, remove: () => setSelectedBrand((items) => items.filter((item) => item !== value)) })),
    ...selectedCategory.map((value) => ({ label: value, remove: () => setSelectedCategory((items) => items.filter((item) => item !== value)) })),
    ...selectedColour.map((value) => ({ label: value, remove: () => setSelectedColour((items) => items.filter((item) => item !== value)) })),
    ...selectedSize.map((value) => ({ label: `Size ${value}`, remove: () => setSelectedSize((items) => items.filter((item) => item !== value)) })),
    ...selectedAvailability.map((value) => ({ label: value, remove: () => setSelectedAvailability((items) => items.filter((item) => item !== value)) })),
    ...(selectedSale && selectedSale !== "All" ? [{ label: selectedSale, remove: () => setSelectedSale("") }] : []),
    ...(priceRange[0] > minPrice || priceRange[1] < maxPrice ? [{ label: `R ${priceRange[0].toLocaleString("en-ZA")}–${priceRange[1].toLocaleString("en-ZA")}`, remove: () => setPriceRange([minPrice, maxPrice]) }] : []),
  ];

  const handleClearFilters = function () {
    setSelectedSale("");
    setSelectedBrand([]);
    setSelectedCategory([]);
    setSelectedColour([]);
    setSelectedSize([]);
    setSelectedAvailability([]);
    setPriceRange([minPrice, maxPrice]);
    router.push(`/shop`);
  };

  return (
    <aside
      className={`h-full  bg-(--color-surface-secondary) custom-scrollbar overflow-hidden border-(--color-border) border-r ${className} flex flex-col items-center`}
    >
      {!isCollapsed && (isLoadingKickFlowIcon ? (
        <Skeleton
          className={`scale-[1.5] mt-6 h-[10vh] w-50 place-content-center bg-(--color-skeleton) `}
        />
      ) : (
        <Image
          href="/"
          src={KickflowDarkModeIcon}
          alt="KickFlow Icon"
          width={400}
          height={400}
          quality={100}
          className="scale-[1.5] mt-6"
        />
      ))}

      {!isCollapsed && <div id="sidebar-content" className="custom-scrollbar flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain px-5 pb-5">
        <div className="mx-auto w-full max-w-[360px]">
        {isLoading ? <div className="my-5 h-28 animate-pulse rounded-xl bg-(--color-skeleton)" /> : (
          <section className="mt-6 rounded-xl border border-white/[0.08] bg-black/20 px-5 py-6" aria-label="Inventory summary">
            <p className="text-center text-[10px] font-medium tracking-[0.24em] text-white/45">INVENTORY</p>
            <div className="mt-6 grid grid-cols-2 divide-x divide-white/10 text-center">
              <div className="px-2"><p className="text-3xl font-semibold leading-none text-white">{sneaker.length}</p><p className="mt-2 text-[11px] leading-tight text-white/55">Sneakers Available</p></div>
              <div className="px-2"><p className="text-3xl font-semibold leading-none text-white">—</p><p className="mt-2 text-[11px] leading-tight text-white/55">Products</p></div>
            </div>
          </section>
        )}

        <div className="mt-8 flex items-center justify-between">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-white">FILTERS <ArrowDownWideNarrow className="size-4 text-white/55"/></p>
          <button type="button" onClick={handleClearFilters} className="text-xs text-white/55 transition hover:text-white">Clear all</button>
        </div>
        {activeFilters.length > 0 && <div className="mt-5 flex flex-wrap gap-2.5">{activeFilters.map((filter, index) => <button type="button" key={`${filter.label}-${index}`} onClick={filter.remove} className="inline-flex max-w-full items-center gap-1 rounded-full border border-white/10 bg-white/[0.07] px-3 py-1.5 text-[11px] text-white/75 hover:border-violet-400/60"><span className="max-w-36 truncate">{filter.label}</span><X className="size-3 shrink-0"/></button>)}</div>}

        {isLoading ? <SidebarShopAccordionSkeleton /> : <div className="mt-7 w-full">
          <SidebarShopAccordion
            brands={brands} colour={colour} categories={categories} size={size}
            priceRange={priceRange} onPriceRange={setPriceRange} minPrice={minPrice} maxPrice={maxPrice}
            availability={availability} setSelectedSale={setSelectedSale} setSelectedBrand={setSelectedBrand}
            setSelectedCategory={setSelectedCategory} setSelectedColour={setSelectedColour} setSelectedSize={setSelectedSize}
            setSelectedAvailability={setSelectedAvailability} selectedSale={selectedSale} selectedBrand={selectedBrand}
            selectedCategory={selectedCategory} selectedColour={selectedColour} selectedSize={selectedSize}
            selectedAvailability={selectedAvailability}
          />
        </div>}
        </div>
      </div>}

      <div className={`mt-auto flex w-full shrink-0 justify-end pb-4 ${isCollapsed ? "px-2" : "px-4"}`}>
        <button
          type="button"
          onClick={onToggleCollapse}
          disabled={isTransitioning}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!isCollapsed}
          aria-controls="sidebar-content"
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="grid size-9 place-items-center rounded-lg text-white/65 transition hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400"
        >
          <span className="relative grid size-4 place-items-center">
            <PanelLeftClose className={`absolute size-4 transition-all duration-200 motion-reduce:transition-none ${isCollapsed ? "-rotate-90 opacity-0" : "rotate-0 opacity-100"}`} />
            <PanelLeftOpen className={`absolute size-4 transition-all duration-200 motion-reduce:transition-none ${isCollapsed ? "rotate-0 opacity-100" : "rotate-90 opacity-0"}`} />
          </span>
        </button>
      </div>
    </aside>
  );
};
export default Sidebar;
