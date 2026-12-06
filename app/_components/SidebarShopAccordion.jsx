"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Search as SearchIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./UI/accordion";
import { Slider } from "./UI/slider";

const formatPrice = (value) => Number(value || 0).toLocaleString("en-ZA");

function SearchableOptions({ label, options, selected, onToggle }) {
  const [query, setQuery] = useState("");
  const filtered = options.filter((value) => value.toLowerCase().includes(query.trim().toLowerCase()));
  const suggestions = query.trim() ? filtered.slice(0, 5) : [];

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <SearchIcon aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${label.toLowerCase()}...`} aria-label={`Search ${label.toLowerCase()}`} className="h-10 w-full min-w-0 rounded-full border border-white/10 bg-black/25 py-2 pl-9 pr-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-violet-400/70" />
      </div>
      {suggestions.length > 0 && (
        <div className="max-h-28 overflow-y-auto overscroll-contain rounded-lg border border-white/10 bg-[#18191c] p-1.5 custom-scrollbar" aria-label={`${label} suggestions`}>
          {suggestions.map((value) => <button type="button" key={value} onClick={() => { onToggle(value); setQuery(""); }} className="block w-full rounded-md px-2.5 py-2 text-left text-xs text-white/80 hover:bg-white/10">{value}</button>)}
        </div>
      )}
      <div className="grid max-h-[136px] grid-cols-2 auto-rows-[38px] gap-2 overflow-y-auto overscroll-contain pr-1 custom-scrollbar" aria-label={`${label} options`}>
        {filtered.map((value) => (
          <button type="button" key={value} aria-pressed={selected.includes(value)} onClick={() => onToggle(value)} className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 text-left text-xs transition ${selected.includes(value) ? "border-violet-400 bg-violet-500/15 text-white" : "border-white/10 bg-white/[0.035] text-white/75 hover:bg-white/[0.08]"}`}>
            <span className="grid size-4 shrink-0 place-items-center rounded border border-white/25" aria-hidden="true">{selected.includes(value) && <Check className="size-3 text-violet-300" />}</span>
            <span className="truncate">{value}</span>
          </button>
        ))}
        {filtered.length === 0 && <p className="col-span-2 py-2 text-xs text-white/45">No {label.toLowerCase()} found.</p>}
      </div>
    </div>
  );
}

function ColorOptions({ options, selected, onToggle }) {
  const [query, setQuery] = useState("");
  const filtered = options.filter((value) => value.toLowerCase().includes(query.trim().toLowerCase()));
  const suggestions = query.trim() ? filtered.slice(0, 5) : [];
  const colorStyle = (value) => {
    const normalized = value.toLowerCase();
    if (/multi|rainbow|atmos|nike sb/.test(normalized)) return { background: "conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #3b82f6, #8b5cf6, #ef4444)" };
    if (normalized.includes("blue")) return { background: "#1749d1" };
    if (normalized.includes("red")) return { background: "#ef3340" };
    if (normalized.includes("white")) return { background: "#f4f4f5" };
    if (normalized.includes("grey") || normalized.includes("gray")) return { background: "#8b9098" };
    if (normalized.includes("green")) return { background: "#198754" };
    if (normalized.includes("orange")) return { background: "#f97316" };
    if (normalized.includes("pink")) return { background: "#ec4899" };
    return { background: "#111214" };
  };

  const colorButton = (value) => <button key={value} type="button" aria-pressed={selected.includes(value)} onClick={() => onToggle(value)} className={`flex min-w-0 items-center gap-2 rounded-full border px-2.5 text-left text-xs transition ${selected.includes(value) ? "border-violet-400 bg-violet-500/15 text-white" : "border-white/10 bg-white/[0.035] text-white/75 hover:bg-white/[0.08]"}`}><span className={`size-4 shrink-0 rounded-full border ${/white|grey|gray/i.test(value) ? "border-white/40" : "border-white/10"}`} style={colorStyle(value)} /><span className="truncate">{value}</span></button>;

  return (
    <div className="space-y-2.5">
      <div className="relative"><SearchIcon aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search colours..." aria-label="Search colours" className="h-10 w-full min-w-0 rounded-full border border-white/10 bg-black/25 py-2 pl-9 pr-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-violet-400/70" /></div>
      {suggestions.length > 0 && <div className="max-h-28 overflow-y-auto overscroll-contain rounded-lg border border-white/10 bg-[#18191c] p-1.5 custom-scrollbar" aria-label="Colour suggestions">{suggestions.map((value) => <button type="button" key={value} onClick={() => { onToggle(value); setQuery(""); }} className="block w-full rounded-md px-2.5 py-2 text-left text-xs text-white/80 hover:bg-white/10">{value}</button>)}</div>}
      <div className="grid max-h-[136px] grid-cols-2 auto-rows-[38px] gap-2 overflow-y-auto overscroll-contain pr-1 custom-scrollbar" aria-label="Colour options">{filtered.map(colorButton)}{filtered.length === 0 && <p className="col-span-2 py-2 text-xs text-white/45">No colours found.</p>}</div>
    </div>
  );
}

export default function SidebarShopAccordion({
  brands, colour, categories, size, priceRange, onPriceRange, minPrice, maxPrice,
  availability, selectedSale, selectedBrand, selectedCategory, selectedColour,
  selectedSize, selectedAvailability, setSelectedSale, setSelectedBrand,
  setSelectedCategory, setSelectedColour, setSelectedSize, setSelectedAvailability,
}) {
  const [accordionValue, setAccordionValue] = useState([
    "Brands",
    "Categories",
  ]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchTerm = searchParams.get("search") ?? "";
  const hasMountedRef = useRef(false);
  const [selectedMinPrice, selectedMaxPrice] = priceRange;
  const singleOpenValues = ["Colour", "Size", "Price", "Availability", "Sale"];

  const handleAccordionChange = (nextValue) => {
    const openSingleValues = nextValue.filter((value) =>
      singleOpenValues.includes(value),
    );

    if (openSingleValues.length <= 1) {
      setAccordionValue(nextValue);
      return;
    }

    const newlyOpenedValue = openSingleValues.find(
      (value) => !accordionValue.includes(value),
    );
    const activeSingleValue = newlyOpenedValue ?? openSingleValues.at(-1);
    setAccordionValue([
      ...nextValue.filter((value) => !singleOpenValues.includes(value)),
      activeSingleValue,
    ]);
  };

  useEffect(() => {
    // Keep deep links and direct-route navigation intact on the initial render.
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const params = new URLSearchParams();
    if (searchTerm) params.set("search", searchTerm);
    if (selectedMinPrice > 0) {
      params.set("min_price", String(selectedMinPrice));
      params.set("max_price", String(selectedMaxPrice));
    }
    if (selectedSale) params.set("sale", selectedSale);
    selectedBrand.forEach((value) => params.append("brand", value));
    selectedCategory.forEach((value) => params.append("category", value));
    selectedColour.forEach((value) => params.append("colour", value));
    selectedSize.forEach((value) => params.append("size", value));
    selectedAvailability.forEach((value) => params.append("stock", value));
    const query = params.toString();
    router.push(query ? `/shop?${query}` : "/shop");
  }, [router, searchTerm, selectedMinPrice, selectedMaxPrice, selectedSale, selectedBrand, selectedCategory, selectedColour, selectedSize, selectedAvailability]);

  const toggle = (values, setter, value) => setter(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

  return (
    <Accordion multiple value={accordionValue} onValueChange={handleAccordionChange} className="w-full px-2">
      <AccordionItem value="Brands" className="border-white/[0.08]">
        <AccordionTrigger className="py-5 text-[15px] text-white">Brands</AccordionTrigger>
        <AccordionContent className="pb-6 text-white/75"><SearchableOptions label="Brands" options={brands} selected={selectedBrand} onToggle={(value) => toggle(selectedBrand, setSelectedBrand, value)} /></AccordionContent>
      </AccordionItem>
      <AccordionItem value="Categories" className="border-white/[0.08]">
        <AccordionTrigger className="py-5 text-[15px] text-white">Categories</AccordionTrigger>
        <AccordionContent className="pb-6"><SearchableOptions label="Categories" options={categories} selected={selectedCategory} onToggle={(value) => toggle(selectedCategory, setSelectedCategory, value)} /></AccordionContent>
      </AccordionItem>
      <AccordionItem value="Colour" className="border-white/[0.08]">
        <AccordionTrigger className="py-5 text-[15px] text-white">Colour</AccordionTrigger>
        <AccordionContent className="pb-6"><ColorOptions options={colour} selected={selectedColour} onToggle={(value) => toggle(selectedColour, setSelectedColour, value)} /></AccordionContent>
      </AccordionItem>
      <AccordionItem value="Size" className="border-white/[0.08]">
        <AccordionTrigger className="py-5 text-[15px] text-white">Size</AccordionTrigger>
        <AccordionContent className="grid max-h-[136px] grid-cols-2 auto-rows-[38px] gap-2 overflow-y-auto overscroll-contain pb-6 pr-1 custom-scrollbar">{size.map((value) => <button key={value} type="button" aria-pressed={selectedSize.includes(value)} onClick={() => toggle(selectedSize, setSelectedSize, value)} className={`rounded-lg border text-sm transition ${selectedSize.includes(value) ? "border-violet-400 bg-violet-600 text-white" : "border-white/10 bg-white/[0.035] text-white/75 hover:bg-white/[0.08]"}`}>{value}</button>)}</AccordionContent>
      </AccordionItem>
      <AccordionItem value="Price" className="border-white/[0.08]">
        <AccordionTrigger className="py-5 text-[15px] text-white">Price</AccordionTrigger>
        <AccordionContent className="space-y-6 pb-6">
          <Slider value={priceRange} min={minPrice} max={Math.max(maxPrice, minPrice + 1)} step={100} onValueChange={onPriceRange} className="px-1 pt-2" />
          <div className="grid grid-cols-2 gap-2">{[0, 1].map((index) => <label key={index} className="flex min-w-0 items-center rounded-lg border border-white/10 bg-white/[0.035] px-2.5 text-xs text-white/45">{index === 0 ? "Min: R" : "Max: R"}<input aria-label={index === 0 ? "Minimum price" : "Maximum price"} type="number" min={minPrice} max={maxPrice} value={priceRange[index]} onChange={(event) => { const next = [...priceRange]; next[index] = Number(event.target.value); if (next[0] <= next[1]) onPriceRange(next); }} className="min-w-0 w-full bg-transparent px-1.5 py-2 text-xs text-white outline-none" /></label>)}</div>
          <p className="text-[11px] text-white/40">R {formatPrice(minPrice)} – R {formatPrice(maxPrice)}</p>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="Availability" className="border-white/[0.08]">
        <AccordionTrigger className="py-5 text-[15px] text-white">Availability</AccordionTrigger>
        <AccordionContent className="grid grid-cols-2 gap-2.5 pb-6">{availability.map((value) => <button key={value} type="button" aria-pressed={selectedAvailability.includes(value)} onClick={() => toggle(selectedAvailability, setSelectedAvailability, value)} className={`rounded-full border px-3 py-3 text-xs transition ${selectedAvailability.includes(value) ? "border-violet-400 bg-violet-500/15 text-white" : "border-white/10 bg-white/[0.035] text-white/70 hover:bg-white/[0.08]"}`}>{value}</button>)}</AccordionContent>
      </AccordionItem>
      <AccordionItem value="Sale" className="border-b-0 border-white/[0.08]">
        <AccordionTrigger className="py-5 text-[15px] text-white">Sale</AccordionTrigger>
        <AccordionContent className="pb-6"><div className="grid grid-cols-3 rounded-full border border-white/10 bg-white/[0.035] p-1.5">{[["", "All"], ["On sale", "On Sale"], ["Not on sale", "Not on Sale"]].map(([value, label]) => <button key={label} type="button" aria-pressed={selectedSale === value || (!selectedSale && !value)} onClick={() => setSelectedSale(value)} className={`rounded-full px-1 py-3 text-[11px] transition ${selectedSale === value || (!selectedSale && !value) ? "bg-violet-600 text-white" : "text-white/60 hover:text-white"}`}>{label}</button>)}</div></AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
