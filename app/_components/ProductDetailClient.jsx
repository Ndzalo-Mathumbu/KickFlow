"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  MessageCircle,
  Image as ImageIcon,
  ShoppingBag,
  ShieldCheck,
  Star,
  Truck,
  UserRound,
  X,
  ZoomIn,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addToCart } from "@/app/_lib/actions";
import {
  formatZarPrice,
  getSneakerAccentColor,
  getSneakerPricing,
  isSneakerOutOfStock,
  shouldUnoptimizeImage,
} from "@/app/_lib/sneaker-card-utils";
import { cn } from "@/app/_lib/utils";
import BookmarkSneaker from "./Bookmark";
import { ErrorAlert, SuccessAlert } from "./Notifications";
import SneakerCard from "./SneakerCard";
import { Button } from "./UI/button";

const TABS = ["Description", "Reviews", "Seller Details", "Authenticity & Delivery"];
const DETAIL_PHOTO_TITLES = ["Inner Size Tag", "Box Label & SKU", "Outsole Grip", "Heel Stitching"];
const DEMO_PRODUCT_REVIEWS = [
  { name: "Lerato M.", initials: "LM", rating: 5, date: "Nov 2026", size: "UK 6", comment: "Arrived exactly as described and the condition was even better than I expected. The sizing notes were helpful." },
  { name: "Thabo K.", initials: "TK", rating: 5, date: "Oct 2026", size: "UK 9", comment: "Really happy with the pair. Photos matched the details and delivery was quick." },
  { name: "Ayesha P.", initials: "AP", rating: 4, date: "Oct 2026", size: "UK 7", comment: "Great quality and a smooth purchase. I would check the size chart carefully, but the fit worked well for me." },
];
const DEMO_SELLER_REVIEWS = [
  { name: "Musa D.", initials: "MD", rating: 5, date: "Nov 2026", comment: "Clear updates from the seller and the shoes were packed with care." },
  { name: "Keisha R.", initials: "KR", rating: 5, date: "Oct 2026", comment: "Item matched the listing. Questions were answered promptly." },
];

function BuyerReviewCard({ review }) {
  return (
    <article className="rounded-xl border border-(--color-border) bg-(--color-background)/35 p-4">
      <div className="flex items-start gap-3">
        {review.avatar ? (
          <div className="relative size-10 shrink-0 overflow-hidden rounded-full">
            <Image src={review.avatar} alt={`${review.name} avatar`} fill sizes="40px" unoptimized className="object-cover" />
          </div>
        ) : (
          <div aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-(--color-brand)/15 text-xs font-semibold text-(--color-brand)">{review.initials}</div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="font-medium">{review.name}</p>
            <span className="text-xs text-(--color-text-muted)">{review.date}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="flex text-(--color-brand)" aria-label={`${review.rating} out of 5 stars`}>
              {Array.from({ length: 5 }, (_, index) => <Star key={index} aria-hidden="true" className={`size-3.5 ${index < review.rating ? "fill-current" : "opacity-30"}`} />)}
            </span>
            {review.size && <span className="rounded-full border border-(--color-border) px-2 py-0.5 text-[10px] text-(--color-text-muted)">{review.size}</span>}
          </div>
          <p className="mt-3 text-sm leading-6 text-(--color-text-secondary)">{review.comment}</p>
        </div>
      </div>
    </article>
  );
}

const colorNames = {
  red: "#ef4444", crimson: "#ef4444", burgundy: "#881337", orange: "#f97316",
  clay: "#c76b45", yellow: "#eab308", gold: "#d4a017", green: "#22c55e",
  olive: "#687442", blue: "#3b82f6", navy: "#1e3a8a", purple: "#a855f7",
  violet: "#8b5cf6", pink: "#ec4899", rose: "#f43f5e", brown: "#a16207",
  tan: "#c49a6c", beige: "#d6c3a1", cream: "#f5f0df", white: "#f8fafc",
  black: "#27272a", grey: "#94a3b8", gray: "#94a3b8", silver: "#cbd5e1",
};

function colorValue(name) {
  const word = String(name ?? "").toLowerCase().match(/[a-z]+/)?.[0];
  return colorNames[word] ?? getSneakerAccentColor(name);
}

function ProductStars({ rating }) {
  const value = Number(rating);
  const hasRating = Number.isFinite(value) && value > 0;
  return (
    <span className="inline-flex items-center gap-2" aria-label={hasRating ? `Rated ${value.toFixed(1)} out of 5` : "Not yet rated"}>
      <span className="flex text-(--color-brand)" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className={index < Math.round(value) ? "opacity-100" : "opacity-30"}>★</span>
        ))}
      </span>
      <span className="text-sm text-(--color-text-secondary)">{hasRating ? value.toFixed(1) : "No rating yet"}</span>
    </span>
  );
}

export default function ProductDetailClient({ product, relatedProducts = [] }) {
  const images = useMemo(
    () => (Array.isArray(product.image) ? product.image.filter((image) => typeof image === "string" && image.trim()) : []),
    [product.image],
  );
  const additionalInfo = typeof product.reviews === "string" && product.reviews.trim()
    ? product.reviews.trim()
    : "Condition notes: Clean pair with light signs of wear. Sizing: true to size. Includes original box; no major flaws noted.";
  const sizes = useMemo(
    () => [...new Set((product.size ?? []).map((value) => {
      const normalized = String(value).trim().replace(/^UK\s*/i, "");
      const size = Number(normalized);
      return Number.isFinite(size) && size > 0 ? `UK ${size}` : null;
    }).filter(Boolean))],
    [product.size],
  );
  const colors = useMemo(
    () => [...new Set((product.colorways?.length
      ? product.colorways.map((colorway) => colorway.color || colorway.name)
      : String(product.color ?? "").split(/[\/|,]+/)).map((color) => String(color).trim()).filter(Boolean))],
    [product.color, product.colorways],
  );
  const [activeImage, setActiveImage] = useState(0);
  const [activeTab, setActiveTab] = useState("Description");
  const [selectedSize, setSelectedSize] = useState(sizes[0] ?? null);
  const [selectedColor, setSelectedColor] = useState(colors[0] ?? "");
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomMode, setZoomMode] = useState("product");
  const [zoomIndex, setZoomIndex] = useState(0);
  const [cartBusy, setCartBusy] = useState(false);
  const [thumbnailSplitIndex, setThumbnailSplitIndex] = useState(4);
  const galleryMainImageRef = useRef(null);
  const thumbnailTrackRef = useRef(null);
  const touchStartX = useRef(null);
  const pointerStartX = useRef(null);
  const suppressZoom = useRef(false);
  const pricing = getSneakerPricing(product);
  const outOfStock = isSneakerOutOfStock(product);
  const lowStock = !outOfStock && Number(product.numRemaining) > 0 && Number(product.numRemaining) <= 5;
  const accent = getSneakerAccentColor(selectedColor || product.color);
  const activeImageUrl = images[activeImage] ?? null;
  const fallbackImageUrl = useMemo(
    () => images.find((_, index) => index !== activeImage) ?? null,
    [images, activeImage],
  );
  const rating = Number(product.rate);
  const seededAverageRating = DEMO_PRODUCT_REVIEWS.reduce((total, review) => total + review.rating, 0) / DEMO_PRODUCT_REVIEWS.length;
  const displayRating = Number.isFinite(rating) && rating > 0 ? rating : seededAverageRating;
  const detailPhotoUrls = useMemo(() => images.slice(1, 5), [images]);
  const extraPhotoItems = useMemo(
    () => detailPhotoUrls.map((src, index) => ({ src, title: DETAIL_PHOTO_TITLES[index], imageIndex: index + 1 })),
    [detailPhotoUrls],
  );
  const productPhotoItems = useMemo(
    () => images.map((src, index) => ({ src, title: `${product.name} · Image ${index + 1}`, imageIndex: index })),
    [images, product.name],
  );
  const lightboxItems = zoomMode === "extra" ? extraPhotoItems : productPhotoItems;
  const lightboxItem = lightboxItems[zoomIndex] ?? null;
  const isNewArrival = Boolean(product.isNewArrival);

  const selectImage = useCallback((next) => {
    if (!images.length) return;
    setActiveImage((current) => (next + images.length) % images.length);
  }, [images.length]);

  const openLightbox = useCallback((mode, index) => {
    const currentItems = mode === "extra" ? extraPhotoItems : productPhotoItems;
    if (!currentItems[index]) return;
    setZoomMode(mode);
    setZoomIndex(index);
    setActiveImage(currentItems[index].imageIndex);
    setZoomOpen(true);
  }, [extraPhotoItems, productPhotoItems]);

  const moveLightbox = useCallback((direction) => {
    const currentItems = zoomMode === "extra" ? extraPhotoItems : productPhotoItems;
    if (currentItems.length < 2) return;
    const next = (zoomIndex + direction + currentItems.length) % currentItems.length;
    setZoomIndex(next);
    setActiveImage(currentItems[next].imageIndex);
  }, [extraPhotoItems, productPhotoItems, zoomIndex, zoomMode]);

  useEffect(() => {
    const mainImage = galleryMainImageRef.current;
    const thumbnail = thumbnailTrackRef.current?.querySelector("button");
    if (!mainImage || !thumbnail) return undefined;

    const updateSplit = () => {
      const thumbnailHeight = thumbnail.getBoundingClientRect().height;
      const trackStyles = window.getComputedStyle(thumbnailTrackRef.current);
      const gap = Number.parseFloat(trackStyles.rowGap) || 10;
      if (!thumbnailHeight) return;
      const fitCount = Math.max(1, Math.floor((mainImage.clientHeight + gap) / (thumbnailHeight + gap)));
      setThumbnailSplitIndex((current) => current === fitCount ? current : fitCount);
    };

    updateSplit();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(updateSplit);
    observer.observe(mainImage);
    observer.observe(thumbnail);
    return () => observer.disconnect();
  }, [images.length]);

  useEffect(() => {
    if (!zoomOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setZoomOpen(false);
      if (event.key === "ArrowLeft") moveLightbox(-1);
      if (event.key === "ArrowRight") moveLightbox(1);
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [moveLightbox, zoomOpen]);

  // Resolves the selected size and colorway to its Inventory row before invoking the existing cart action.
  const addCurrentProductToCart = async () => {
    if (cartBusy || outOfStock) return;
    setCartBusy(true);
    try {
      const formData = new FormData();
      if (product.inventoryOptions?.length) {
        const selectedNumericSize = Number(String(selectedSize ?? "").replace(/^UK\s*/i, ""));
        const inventory = product.inventoryOptions.find((option) =>
          Number(option.size) === selectedNumericSize &&
          (option.color === selectedColor || option.colorwayName === selectedColor) &&
          option.quantity > 0,
        );
        if (!inventory) throw new Error("Choose an available color and size before adding this listing to your cart.");
        formData.set("inventoryId", String(inventory.inventoryId));
      }
      await addToCart(formData);
      window.dispatchEvent(new Event("kickflow:cart-updated"));
      SuccessAlert(`${product.name} added to your cart.`);
    } catch (error) {
      ErrorAlert(error?.message || "Unable to add this item to your cart.");
    } finally {
      setCartBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-6 pt-24 pb-24 text-(--color-text-primary) sm:px-10 sm:pt-28 lg:px-14 lg:pb-12" style={{ "--product-accent": accent }}>
      <div className="mb-5 flex items-center gap-2 text-sm text-(--color-text-muted)">
        <Link href="/shop" className="inline-flex items-center gap-1.5 transition hover:text-(--color-text-primary)">
          <ArrowLeft className="size-4" aria-hidden="true" /> Shop
        </Link>
        <span aria-hidden="true">/</span>
        <span className="max-w-[60vw] truncate text-(--color-text-secondary)">{product.name}</span>
      </div>

      <section className="grid min-w-0 gap-6 lg:grid-cols-2 lg:gap-10" aria-label="Product overview">
        <div className="grid min-w-0 gap-x-3 gap-y-2.5 lg:grid-cols-[72px_minmax(0,1fr)]">
          <div ref={galleryMainImageRef} className="group relative order-1 aspect-square min-w-0 overflow-hidden rounded-3xl lg:col-start-2 lg:row-start-1">
            {activeImageUrl ? (
              <div className="absolute inset-0 flex touch-pan-y items-center justify-center"
                onPointerDown={(event) => { pointerStartX.current = event.pointerType === "mouse" ? event.clientX : null; }}
                onPointerUp={(event) => {
                  if (pointerStartX.current === null) return;
                  const delta = event.clientX - pointerStartX.current;
                  pointerStartX.current = null;
                  if (Math.abs(delta) > 45) {
                    suppressZoom.current = true;
                    event.preventDefault();
                    selectImage(activeImage + (delta < 0 ? 1 : -1));
                    window.setTimeout(() => { suppressZoom.current = false; }, 300);
                  }
                }}
                onTouchStart={(event) => { touchStartX.current = event.touches[0].clientX; }}
                onTouchEnd={(event) => {
                  if (touchStartX.current === null) return;
                  const delta = event.changedTouches[0].clientX - touchStartX.current;
                  touchStartX.current = null;
                  if (Math.abs(delta) > 45) selectImage(activeImage + (delta < 0 ? 1 : -1));
                }}>
                <button type="button" onClick={() => { if (suppressZoom.current) { suppressZoom.current = false; return; } openLightbox("product", activeImage); }} aria-label="Zoom product image" className="absolute inset-0 z-[1] cursor-zoom-in">
                  <Image src={activeImageUrl} alt={product.name} fill priority sizes="(max-width: 1024px) 100vw, 50vw" unoptimized={shouldUnoptimizeImage(activeImageUrl)} className="object-cover transition-transform duration-300 hover:scale-[1.025]" />
                </button>
                {images.length > 1 && <>
                  <button type="button" aria-label="Previous product image" onClick={() => selectImage(activeImage - 1)} className="pointer-events-none absolute left-3 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-white/10 bg-black/55 text-white opacity-0 backdrop-blur transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"><ChevronLeft className="size-5" /></button>
                  <button type="button" aria-label="Next product image" onClick={() => selectImage(activeImage + 1)} className="pointer-events-none absolute right-3 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-white/10 bg-black/55 text-white opacity-0 backdrop-blur transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"><ChevronRight className="size-5" /></button>
                </>}
                <button type="button" aria-label="Inspect image at full size" onClick={() => openLightbox("product", activeImage)} className="pointer-events-none absolute bottom-4 right-4 z-10 grid size-10 place-items-center rounded-full border border-white/10 bg-black/60 text-white opacity-0 backdrop-blur transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"><ZoomIn className="size-5" /></button>
                {images.length > 1 && <div className="pointer-events-none absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                  {images.map((_, index) => <button key={index} type="button" aria-label={`Show image ${index + 1}`} aria-current={activeImage === index ? "true" : undefined} onClick={() => selectImage(index)} className={cn("h-1.5 rounded-full transition-all duration-200", activeImage === index ? "w-5 bg-(--product-accent)" : "w-1.5 bg-white/55 hover:bg-white/85")} />)}
                </div>}
              </div>
            ) : (
              <div className="grid h-full place-items-center p-8 text-center text-sm text-(--color-text-muted)"><Box className="mb-2 size-8" />Product images are not available.</div>
            )}
          </div>
          {images.length > 1 && <div ref={thumbnailTrackRef} className="order-2 flex flex-wrap gap-2.5 overflow-visible lg:col-start-1 lg:row-start-1 lg:flex-nowrap lg:flex-col">
            {images.slice(0, thumbnailSplitIndex).map((src, index) => (
              <button key={`${src}-${index}`} type="button" onClick={() => selectImage(index)}
                aria-label={`Show product image ${index + 1}`} aria-current={activeImage === index ? "true" : undefined}
                className={cn("relative size-16 shrink-0 overflow-hidden rounded-xl border transition sm:size-[72px]", activeImage === index ? "border-(--color-brand)/70 ring-1 ring-(--color-brand)/25" : "border-(--color-border)/60 hover:border-(--color-border-strong)")}>
                <Image src={src} alt={`${product.name} thumbnail ${index + 1}`} fill sizes="72px" unoptimized={shouldUnoptimizeImage(src)} className="object-cover" />
              </button>
            ))}
          </div>}
          {images.length > thumbnailSplitIndex && <div className="order-3 flex flex-wrap gap-2.5 overflow-visible lg:col-start-2 lg:row-start-2">
            {images.slice(thumbnailSplitIndex).map((src, offset) => {
              const index = offset + thumbnailSplitIndex;
              return <button key={`${src}-${index}`} type="button" onClick={() => selectImage(index)}
                aria-label={`Show product image ${index + 1}`} aria-current={activeImage === index ? "true" : undefined}
                className={cn("relative size-16 shrink-0 overflow-hidden rounded-xl border transition sm:size-[72px]", activeImage === index ? "border-(--color-brand)/70 ring-1 ring-(--color-brand)/25" : "border-(--color-border)/60 hover:border-(--color-border-strong)")}>
                <Image src={src} alt={`${product.name} thumbnail ${index + 1}`} fill sizes="72px" unoptimized={shouldUnoptimizeImage(src)} className="object-cover" />
              </button>;
            })}
          </div>}
        </div>

        <div className="flex min-w-0 flex-col py-1 lg:py-3">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-(--color-brand)/30 bg-(--color-brand)/10 px-3 py-1 text-xs font-semibold text-(--color-brand)">{isNewArrival ? "New Arrival" : product.category || "KickFlow listing"}</span>
            {lowStock ? <span className="rounded-full border border-(--color-warning)/30 bg-(--color-warning)/10 px-3 py-1 text-xs font-medium text-(--color-warning)">Only {product.numRemaining} left</span> : product.stock ? <span className="rounded-full border border-(--color-border) bg-(--color-surface-secondary) px-3 py-1 text-xs text-(--color-text-secondary)">{product.stock}</span> : null}
          </div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-(--color-text-muted)">{product.brand}</p>
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{product.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <ProductStars rating={displayRating} />
            <span className="text-sm text-(--color-text-muted)">{DEMO_PRODUCT_REVIEWS.length} sample buyer reviews</span>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className={cn("text-2xl font-semibold tabular-nums", pricing.isOnSale ? "text-(--color-brand)" : "text-(--color-text-primary)")}>{formatZarPrice(pricing.discountedPrice)}</span>
            {pricing.isOnSale && <>
              <span className="text-base text-(--color-text-muted) line-through tabular-nums">{formatZarPrice(pricing.originalPrice)}</span>
              <span className="rounded-full bg-(--color-success)/12 px-2.5 py-1 text-xs font-semibold text-(--color-success)">-{pricing.discountPercent}%</span>
            </>}
          </div>

          <p className="mt-4 max-w-2xl text-sm leading-7 text-(--color-text-secondary)">{product.description || "A carefully selected pair from the KickFlow marketplace."}</p>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between gap-3 text-sm">
              <span className="font-medium">Colorway</span>
              <span className="truncate text-(--color-text-muted)">{selectedColor || product.color || "Not specified"}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(colors.length ? colors : [product.color || "KickFlow accent"]).map((color, index) => (
                <button key={`${color}-${index}`} type="button" onClick={() => setSelectedColor(color)} aria-label={`Select ${color} color`} aria-pressed={selectedColor === color}
                  className={cn("grid size-9 place-items-center rounded-full border transition", selectedColor === color ? "border-(--color-brand) ring-2 ring-(--color-brand)/40 ring-offset-2 ring-offset-(--color-background)" : "border-(--color-border) hover:scale-105")}
                  style={{ background: color.includes(" ") || color.includes("/") ? `linear-gradient(135deg, ${colorValue(color.split(/[\s/]+/)[0])} 0%, ${colorValue(color.split(/[\s/]+/).at(-1))} 100%)` : colorValue(color) }}>
                  {selectedColor === color && <Check className="size-4 drop-shadow text-white" />}
                </button>
              ))}
            </div>
          </div>

          {sizes.length > 0 && <div className="mt-5">
            <div className="mb-2 flex items-center text-sm"><span className="font-medium">Size</span></div>
            <div className="flex flex-wrap gap-2">
              {sizes.map((size) => <button key={size} type="button" onClick={() => setSelectedSize(size)} aria-pressed={selectedSize === size} className={cn("min-w-12 rounded-xl border px-3 py-2 text-sm font-medium transition", selectedSize === size ? "border-(--color-brand) bg-(--color-brand)/12 text-(--color-brand) ring-1 ring-(--color-brand)/50" : "border-(--color-border) bg-(--color-surface-secondary) hover:border-(--color-brand)/50")}>{size}</button>)}
            </div>
          </div>}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button type="button" disabled={outOfStock || cartBusy} onClick={addCurrentProductToCart} className="h-12 min-w-0 flex-1 rounded-xl bg-(--color-brand) px-5 font-semibold text-white shadow-[0_8px_26px_-12px_var(--color-brand)] hover:bg-(--color-brand-hover) disabled:cursor-not-allowed disabled:opacity-50">
              {cartBusy ? "Adding…" : outOfStock ? "Out of Stock" : <><ShoppingBag className="mr-2 size-4" />Add to Cart</>}
            </Button>
            <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-(--color-border) bg-(--color-surface-secondary) transition-colors hover:border-(--color-brand)/50 hover:bg-(--color-brand)/5" aria-label="Wishlist">
              <BookmarkSneaker iconOnly sneakerID={product.productId ?? product.id} sneakerWishlist={Boolean(product.wishlist)} className="size-5 text-(--color-text-primary)" containerClassName="flex size-full cursor-pointer items-center justify-center" />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-(--color-border) pt-4 text-center text-[10px] leading-tight text-(--color-text-muted) sm:text-xs">
            <div className="flex flex-col items-center gap-1.5"><ShieldCheck className="size-4 text-(--color-brand)" /><span>Authenticity Verified</span></div>
            <div className="flex flex-col items-center gap-1.5"><Truck className="size-4 text-(--color-brand)" /><span>Fast Delivery</span></div>
            <div className="flex flex-col items-center gap-1.5"><LockKeyhole className="size-4 text-(--color-brand)" /><span>Secure Payment</span></div>
          </div>
        </div>
      </section>

      <section className="mt-10 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]" aria-label="Product information">
        <div className="flex h-[420px] min-w-0 flex-col overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-surface-secondary)">
          <div role="tablist" aria-label="Product information tabs" className="flex shrink-0 flex-wrap justify-center gap-1 border-b border-(--color-border) px-3 pt-2 sm:px-5">
            {TABS.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={cn("relative shrink-0 px-3 py-3 text-xs font-medium transition sm:px-4 sm:text-sm", activeTab === tab ? "text-(--color-brand) after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-(--color-brand)" : "text-(--color-text-muted) hover:text-(--color-text-primary)")}>{tab}</button>)}
          </div>
          <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto p-5 custom-scrollbar sm:p-7">
            {activeTab === "Description" && <div>
              <p className="max-w-3xl whitespace-pre-line text-sm leading-7 text-(--color-text-secondary)">{product.description || `${product.brand} ${product.name} from the KickFlow marketplace.`}</p>
              <div className="mt-4 rounded-xl border border-(--color-border) bg-(--color-background)/35 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">Additional Information</h3>
                <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-(--color-text-secondary)">{additionalInfo}</p>
              </div>
              <div className="mt-6">
                <h3 className="mb-3 text-sm font-semibold">Extra Photos</h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {DETAIL_PHOTO_TITLES.map((title, index) => {
                    const imageUrl = detailPhotoUrls[index];
                    return <div key={title} className="min-w-0">
                      {imageUrl ? <button type="button" onClick={() => openLightbox("extra", index)} aria-label={`Open ${title} photo`} className="group relative block aspect-square w-full cursor-pointer overflow-hidden rounded-xl border border-(--color-border) bg-(--color-background)/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)">
                        <Image src={imageUrl} alt={`${product.name}: ${title}`} fill sizes="(max-width: 640px) 45vw, 20vw" unoptimized={shouldUnoptimizeImage(imageUrl)} className="object-cover transition-transform duration-200 group-hover:scale-[1.03]" />
                      </button> : <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-(--color-border) bg-(--color-background)/55 text-(--color-text-muted)"><div className="flex flex-col items-center gap-2 p-3 text-center"><ImageIcon className="size-5 text-(--color-brand)" /><span className="text-[10px] leading-4">Seller photo slot</span></div></div>}
                      <p className="mt-2 text-xs font-medium leading-4 text-(--color-text-secondary)">{title}</p>
                      {!imageUrl && <p className="mt-0.5 text-[10px] text-(--color-text-muted)">No extra image in this listing</p>}
                    </div>;
                  })}
                </div>
              </div>
            </div>}
            {activeTab === "Reviews" && <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-(--color-border) bg-(--color-background)/45 p-4">
                <span className="text-4xl font-bold tabular-nums">{displayRating.toFixed(1)}</span>
                <div><ProductStars rating={displayRating} /><p className="mt-1 text-xs text-(--color-text-muted)">{DEMO_PRODUCT_REVIEWS.length} sample buyer reviews</p></div>
              </div>
              <p className="text-xs text-(--color-text-muted)">Example reviews shown until verified buyer reviews are available for this listing.</p>
              <div className="space-y-3">{DEMO_PRODUCT_REVIEWS.map((review) => <BuyerReviewCard key={`${review.name}-${review.date}`} review={review} />)}</div>
            </div>}
            {activeTab === "Seller Details" && <div className="rounded-2xl border border-(--color-border) bg-(--color-background)/45 p-5 sm:p-6">
              <div className="flex items-center gap-3"><div className="grid size-12 place-items-center rounded-full bg-(--color-brand)/15 text-(--color-brand)"><UserRound className="size-5" /></div><div className="min-w-0"><p className="flex flex-wrap items-center gap-1.5 font-semibold">KickFlow Sample Seller <BadgeCheck aria-label="Sample verified seller" className="size-4 text-(--color-brand)" /></p><p className="text-xs text-(--color-text-muted)">Demo seller profile · response time within 2 hours</p></div></div>
              <div className="mt-5 grid grid-cols-2 gap-3 text-sm"><div className="rounded-xl border border-(--color-border) p-3"><p className="text-xs text-(--color-text-muted)">Seller rating</p><p className="mt-1 flex items-center gap-1.5 font-medium"><Star aria-hidden="true" className="size-3.5 fill-current text-(--color-brand)" />5.0 <span className="text-xs font-normal text-(--color-text-muted)">({DEMO_SELLER_REVIEWS.length} samples)</span></p></div><div className="rounded-xl border border-(--color-border) p-3"><p className="text-xs text-(--color-text-muted)">Completed sales</p><p className="mt-1 font-medium">128 sample sales</p></div></div>
              <button type="button" disabled title="In-app seller chat is not connected yet" className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-(--color-brand) px-4 text-sm font-semibold text-white opacity-55"><MessageCircle className="size-4" />Chat with Seller</button>
              <p className="mt-2 text-center text-xs text-(--color-text-muted)">Seller profile and feedback below are sample data. In-app messaging is not connected yet.</p>
              <div className="mt-6 border-t border-(--color-border) pt-5">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2"><div><h3 className="font-semibold">Seller Ratings &amp; Buyer Reviews</h3><p className="mt-1 text-xs text-(--color-text-muted)">Example feedback from past buyers</p></div><span className="text-sm font-semibold text-(--color-brand)">5.0 / 5</span></div>
                <div className="space-y-3">{DEMO_SELLER_REVIEWS.map((review) => <BuyerReviewCard key={`${review.name}-${review.date}`} review={review} />)}</div>
              </div>
            </div>}
            {activeTab === "Authenticity & Delivery" && <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-(--color-border) bg-(--color-background)/45 p-4"><ShieldCheck className="mb-3 size-5 text-(--color-brand)" /><h3 className="font-semibold">Authenticity review</h3><p className="mt-2 text-sm leading-6 text-(--color-text-secondary)">KickFlow’s inspection checks key construction details, materials, labels, and identifiers before a pair is marked verified.</p></div>
              <div className="rounded-xl border border-(--color-border) bg-(--color-background)/45 p-4"><Truck className="mb-3 size-5 text-(--color-brand)" /><h3 className="font-semibold">Delivery and returns</h3><p className="mt-2 text-sm leading-6 text-(--color-text-secondary)">Delivery timing and return eligibility depend on the order and destination. Review the terms shown at checkout before completing payment.</p></div>
            </div>}
          </div>
        </div>

        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl lg:aspect-auto lg:h-[420px]">
          {product.videoUrl ? <video src={product.videoUrl} autoPlay muted loop playsInline controls className="absolute inset-0 size-full object-cover" aria-label={`${product.name} seller video`} />
            : fallbackImageUrl ? <Image src={fallbackImageUrl} alt={`${product.name} alternate product view`} fill sizes="(max-width: 1024px) 100vw, 40vw" unoptimized={shouldUnoptimizeImage(fallbackImageUrl)} className="object-cover" />
              : <div className="absolute inset-0 flex flex-col justify-end bg-[radial-gradient(ellipse_at_top,var(--color-brand-subtle),transparent_70%)] p-6 sm:p-8"><span className="mb-auto inline-flex size-11 items-center justify-center rounded-full border border-(--color-brand)/30 bg-(--color-brand)/10 text-(--color-brand)"><BadgeCheck className="size-6" /></span><h3 className="text-xl font-semibold">KickFlow Authenticity & Condition</h3><p className="mt-2 max-w-md text-sm leading-6 text-(--color-text-secondary)">Review product details and listing information before purchase. Contact support if you need help with this item.</p></div>}
        </div>
      </section>

      {relatedProducts.length > 0 && <section className="mt-12" aria-labelledby="more-like-this-title">
        <div className="mb-5 flex items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--color-brand)">Picked for you</p><h2 id="more-like-this-title" className="mt-1 text-2xl font-bold tracking-tight">More Like This</h2></div><span className="text-xs text-(--color-text-muted)">Similar styles and brands</span></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">{relatedProducts.slice(0, 4).map((related) => <SneakerCard key={related.id} sneaker={related} showAddToCart={false} />)}</div>
      </section>}

      {zoomOpen && lightboxItem?.src && <div role="dialog" aria-modal="true" aria-label={`Inspect ${lightboxItem.title}`} className="fixed inset-0 z-[100] grid place-items-center bg-black/90 p-4 backdrop-blur-sm" onClick={() => setZoomOpen(false)}>
        <button type="button" aria-label="Close image zoom" onClick={() => setZoomOpen(false)} className="absolute right-4 top-4 z-20 grid size-11 place-items-center rounded-full border border-white/15 bg-white/10 text-white hover:bg-white/20"><X className="size-5" /></button>
        {lightboxItems.length > 1 && <>
          <button type="button" aria-label="Previous image" onClick={(event) => { event.stopPropagation(); moveLightbox(-1); }} className="absolute left-3 top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:left-8"><ChevronLeft className="size-6" /></button>
          <button type="button" aria-label="Next image" onClick={(event) => { event.stopPropagation(); moveLightbox(1); }} className="absolute right-3 top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-8"><ChevronRight className="size-6" /></button>
        </>}
        <div className="relative h-[85dvh] w-full max-w-6xl" onClick={(event) => event.stopPropagation()}><Image src={lightboxItem.src} alt={`${lightboxItem.title} enlarged`} fill sizes="100vw" unoptimized={shouldUnoptimizeImage(lightboxItem.src)} className="object-contain" /></div>
        {lightboxItem.title && <p className="absolute bottom-4 left-1/2 z-20 max-w-[80vw] -translate-x-1/2 truncate rounded-full bg-black/55 px-4 py-2 text-sm text-white backdrop-blur">{lightboxItem.title}</p>}
      </div>}
    </div>
  );
}
