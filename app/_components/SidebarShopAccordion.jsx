"use client";

import { memo, useState } from "react";
import { Check, Search as SearchIcon } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./UI/accordion";
import { Slider } from "./UI/slider";

const formatPrice = (value) => Number(value || 0).toLocaleString("en-ZA");
const formatUkSize = (value) => `UK${String(value).trim().replace(/^uk\s*/i, "")}`;

function SearchableOptions({ label, options, selected, onToggle }) {
  const [query, setQuery] = useState("");
  const filtered = options.filter((value) => value.toLowerCase().includes(query.trim().toLowerCase()));
  const suggestions = query.trim() ? filtered.slice(0, 5) : [];

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <SearchIcon aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-(--color-text-muted)" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${label.toLowerCase()}...`} aria-label={`Search ${label.toLowerCase()}`} className="h-10 w-full min-w-0 rounded-full border border-(--color-input-border) bg-(--color-input-background) py-2 pl-9 pr-3 text-sm text-(--color-input-text) outline-none placeholder:text-(--color-input-placeholder) focus:border-(--color-input-border-focus)" />
      </div>
      {suggestions.length > 0 && (
        <div className="max-h-28 overflow-y-auto overscroll-contain rounded-lg border border-(--color-border) bg-(--color-surface-secondary) p-1.5 custom-scrollbar" aria-label={`${label} suggestions`}>
          {suggestions.map((value) => <button type="button" key={value} onClick={() => { onToggle(value); setQuery(""); }} className="block w-full rounded-md px-2.5 py-2 text-left text-xs text-(--color-text-secondary) hover:bg-(--color-surface-hover)">{value}</button>)}
        </div>
      )}
      <div className="grid max-h-[136px] grid-cols-2 auto-rows-[38px] gap-2 overflow-y-auto overscroll-contain pr-1 custom-scrollbar" aria-label={`${label} options`}>
        {filtered.map((value) => (
          <button type="button" key={value} aria-pressed={selected.includes(value)} onClick={() => onToggle(value)} className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 text-left text-xs transition ${selected.includes(value) ? "border-(--color-brand-hover) bg-(--color-brand-subtle) text-(--color-text-primary)" : "border-(--color-border) bg-(--color-background)/35 text-(--color-text-secondary) hover:bg-(--color-surface-hover)"}`}>
            <span className="grid size-4 shrink-0 place-items-center rounded border border-(--color-border-strong)" aria-hidden="true">{selected.includes(value) && <Check className="size-3 text-(--color-brand-hover)" />}</span>
            <span className="truncate">{value}</span>
          </button>
        ))}
        {filtered.length === 0 && <p className="col-span-2 py-2 text-xs text-(--color-text-muted)">No {label.toLowerCase()} found.</p>}
      </div>
    </div>
  );
}

function ColorOptions({ options, selected, onToggle }) {
  const [query, setQuery] = useState("");
  const filtered = options.filter((value) => value.toLowerCase().includes(query.trim().toLowerCase()));
  const suggestions = query.trim() ? filtered.slice(0, 5) : [];
  // Keep product color names while deriving every swatch from the app's semantic theme tokens.
  const colorStyle = (value) => {
    const normalized = value.toLowerCase();
    if (/multi|rainbow|atmos|nike sb/.test(normalized)) return { background: "conic-gradient(var(--color-error), var(--color-warning), var(--color-brand), var(--color-info), var(--color-success), var(--color-error))" };
    if (normalized.includes("black")) return { background: "var(--color-background)" };
    if (normalized.includes("blue")) return { background: "var(--color-info)" };
    if (normalized.includes("red")) return { background: "var(--color-error)" };
    if (normalized.includes("white")) return { background: "var(--color-text-primary)" };
    if (normalized.includes("grey") || normalized.includes("gray")) return { background: "var(--color-text-muted)" };
    if (normalized.includes("green")) return { background: "var(--color-success)" };
    if (normalized.includes("orange")) return { background: "var(--color-warning)" };
    if (normalized.includes("pink")) return { background: "var(--color-brand-hover)" };
    return { background: "var(--color-surface-card)" };
  };

  const colorButton = (value) => <button key={value} type="button" aria-pressed={selected.includes(value)} onClick={() => onToggle(value)} className={`flex min-w-0 items-center gap-2 rounded-full border px-2.5 text-left text-xs transition ${selected.includes(value) ? "border-(--color-brand-hover) bg-(--color-brand-subtle) text-(--color-text-primary)" : "border-(--color-border) bg-(--color-background)/35 text-(--color-text-secondary) hover:bg-(--color-surface-hover)"}`}><span className={`size-4 shrink-0 rounded-full border ${/white|grey|gray/i.test(value) ? "border-(--color-border-emphasis)" : "border-(--color-border)"}`} style={colorStyle(value)} /><span className="truncate">{value}</span></button>;

  return (
    <div className="space-y-2.5">
      <div className="relative"><SearchIcon aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-(--color-text-muted)" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search colours..." aria-label="Search colours" className="h-10 w-full min-w-0 rounded-full border border-(--color-input-border) bg-(--color-input-background) py-2 pl-9 pr-3 text-sm text-(--color-input-text) outline-none placeholder:text-(--color-input-placeholder) focus:border-(--color-input-border-focus)" /></div>
      {suggestions.length > 0 && <div className="max-h-28 overflow-y-auto overscroll-contain rounded-lg border border-(--color-border) bg-(--color-surface-secondary) p-1.5 custom-scrollbar" aria-label="Colour suggestions">{suggestions.map((value) => <button type="button" key={value} onClick={() => { onToggle(value); setQuery(""); }} className="block w-full rounded-md px-2.5 py-2 text-left text-xs text-(--color-text-secondary) hover:bg-(--color-surface-hover)">{value}</button>)}</div>}
      <div className="grid max-h-[136px] grid-cols-2 auto-rows-[38px] gap-2 overflow-y-auto overscroll-contain pr-1 custom-scrollbar" aria-label="Colour options">{filtered.map(colorButton)}{filtered.length === 0 && <p className="col-span-2 py-2 text-xs text-(--color-text-muted)">No colours found.</p>}</div>
    </div>
  );
}

function SidebarShopAccordion({
  brands, colour, categories, size, priceRange, onPriceRange, minPrice, maxPrice,
  availability, selectedSale, selectedBrand, selectedCategory, selectedColour,
  selectedSize, selectedAvailability, setSelectedSale, setSelectedBrand,
  setSelectedCategory, setSelectedColour, setSelectedSize, setSelectedAvailability,
  accordionValue, onAccordionChange,
}) {
  const toggle = (values, setter, value) => setter(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

  return (
    <Accordion multiple value={accordionValue} onValueChange={onAccordionChange} className="w-full px-2">
      <AccordionItem value="Brands" className="border-(--color-border)">
        <AccordionTrigger className="py-5 text-[15px] text-(--color-text-primary)">Brands</AccordionTrigger>
        <AccordionContent className="pb-6 text-(--color-text-secondary)"><SearchableOptions label="Brands" options={brands} selected={selectedBrand} onToggle={(value) => toggle(selectedBrand, setSelectedBrand, value)} /></AccordionContent>
      </AccordionItem>
      <AccordionItem value="Categories" className="border-(--color-border)">
        <AccordionTrigger className="py-5 text-[15px] text-(--color-text-primary)">Categories</AccordionTrigger>
        <AccordionContent className="pb-6"><SearchableOptions label="Categories" options={categories} selected={selectedCategory} onToggle={(value) => toggle(selectedCategory, setSelectedCategory, value)} /></AccordionContent>
      </AccordionItem>
      <AccordionItem value="Colour" className="border-(--color-border)">
        <AccordionTrigger className="py-5 text-[15px] text-(--color-text-primary)">Colour</AccordionTrigger>
        <AccordionContent className="pb-6"><ColorOptions options={colour} selected={selectedColour} onToggle={(value) => toggle(selectedColour, setSelectedColour, value)} /></AccordionContent>
      </AccordionItem>
      <AccordionItem value="Size" className="border-(--color-border)">
        <AccordionTrigger className="py-5 text-[15px] text-(--color-text-primary)">Size</AccordionTrigger>
        <AccordionContent className="grid max-h-[136px] grid-cols-2 auto-rows-[38px] gap-2 overflow-y-auto overscroll-contain pb-6 pr-1 custom-scrollbar">{size.map((value) => <button key={value} type="button" aria-pressed={selectedSize.includes(value)} onClick={() => toggle(selectedSize, setSelectedSize, value)} className={`rounded-lg border text-sm font-medium tabular-nums transition ${selectedSize.includes(value) ? "border-(--color-brand-hover) bg-(--color-brand-subtle) text-(--color-text-primary)" : "border-(--color-border) bg-(--color-background)/35 text-(--color-text-secondary) hover:bg-(--color-surface-hover)"}`}>{formatUkSize(value)}</button>)}</AccordionContent>
      </AccordionItem>
      <AccordionItem value="Price" className="border-(--color-border)">
        <AccordionTrigger className="py-5 text-[15px] text-(--color-text-primary)">Price</AccordionTrigger>
        <AccordionContent className="space-y-6 pb-6">
          <Slider value={priceRange} min={minPrice} max={Math.max(maxPrice, minPrice + 1)} step={100} onValueChange={onPriceRange} className="px-1 pt-2" />
          <div className="grid grid-cols-2 gap-2">{[0, 1].map((index) => <label key={index} className="flex min-w-0 items-center rounded-lg border border-(--color-border) bg-(--color-background)/35 px-2.5 text-xs text-(--color-text-muted)">{index === 0 ? "Min: R" : "Max: R"}<input aria-label={index === 0 ? "Minimum price" : "Maximum price"} type="number" min={minPrice} max={maxPrice} value={priceRange[index]} onChange={(event) => { const next = [...priceRange]; next[index] = Number(event.target.value); if (next[0] <= next[1]) onPriceRange(next); }} className="min-w-0 w-full bg-transparent px-1.5 py-2 text-xs text-(--color-input-text) outline-none" /></label>)}</div>
          <p className="text-[11px] text-(--color-text-muted)">R {formatPrice(minPrice)} – R {formatPrice(maxPrice)}</p>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="Availability" className="border-(--color-border)">
        <AccordionTrigger className="py-5 text-[15px] text-(--color-text-primary)">Availability</AccordionTrigger>
        <AccordionContent className="grid grid-cols-2 gap-2.5 pb-6">{availability.map((value) => <button key={value} type="button" aria-pressed={selectedAvailability.includes(value)} onClick={() => toggle(selectedAvailability, setSelectedAvailability, value)} className={`rounded-full border px-3 py-3 text-xs transition ${selectedAvailability.includes(value) ? "border-(--color-brand-hover) bg-(--color-brand-subtle) text-(--color-text-primary)" : "border-(--color-border) bg-(--color-background)/35 text-(--color-text-secondary) hover:bg-(--color-surface-hover)"}`}>{value}</button>)}</AccordionContent>
      </AccordionItem>
      <AccordionItem value="Sale" className="border-b-0 border-(--color-border)">
        <AccordionTrigger className="py-5 text-[15px] text-(--color-text-primary)">Sale</AccordionTrigger>
        <AccordionContent className="pb-6"><div className="grid grid-cols-3 rounded-full border border-(--color-border) bg-(--color-background)/35 p-1.5">{[["", "All"], ["On sale", "On Sale"], ["Not on sale", "Not on Sale"]].map(([value, label]) => <button key={label} type="button" aria-pressed={selectedSale === value || (!selectedSale && !value)} onClick={() => setSelectedSale(value)} className={`rounded-full px-1 py-3 text-[11px] transition ${selectedSale === value || (!selectedSale && !value) ? "bg-(--color-brand-subtle) text-(--color-text-primary)" : "text-(--color-text-muted) hover:text-(--color-text-primary)"}`}>{label}</button>)}</div></AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export default memo(SidebarShopAccordion);
