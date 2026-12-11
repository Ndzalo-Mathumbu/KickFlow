"use client";

import { Check, ChevronLeft, ChevronRight, ImageOff, Loader2, ShoppingBag } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addToCart } from "@/app/_lib/actions";
import {
  buildSneakerDetailHref,
  formatZarPrice,
  getSneakerAccentColor,
  getSneakerDotPalette,
  getSaleBadgeConfig,
  getSaleExpiryTimestamp,
  getSneakerPricing,
  isSneakerOutOfStock,
  shouldUnoptimizeImage,
} from "@/app/_lib/sneaker-card-utils";
import { cn } from "@/app/_lib/utils";
import BookmarkSneaker from "./Bookmark";
import { ErrorAlert, SuccessAlert } from "./Notifications";
import SaleBadge from "./SaleBadge";
import SaleCountdown from "./SaleCountdown";
import { Button } from "./UI/button";
import { Skeleton } from "./UI/skeleton";

import { useRouter } from "next/navigation";

/** SneakerCard: image slider, hover zoom, GSAP badges/bookmark, countdown. */
export default function SneakerCard({
  sneaker, product, onAddToCart, onBookmarkToggle, priority = false, className, showAddToCart = true,
}) {
  const router = useRouter()
  const item = sneaker ?? product;
  
const handleItemURL = function(){

console.log('pressed')
}

  // Pair each valid image URL with its matching colorway metadata so pagination dots reflect the slide's true colorway.
  const slides = useMemo(() => {
    if (!item) return [];
    const urls = Array.isArray(item.image)
      ? item.image.filter((s) => typeof s === "string" && s.trim().length > 0)
      : typeof item.image === "string" && item.image.trim().length > 0
        ? [item.image.trim()]
        : [];

    const colorways = Array.isArray(item.colorways) ? item.colorways : [];
    const fallbackColorway =
      colorways.find((cw) => Array.isArray(cw.images) && cw.images.length > 0) ??
      colorways[0] ??
      null;

    return urls.map((url) => {
      const matchedColorway =
        colorways.find(
          (cw) => Array.isArray(cw.images) && cw.images.some((img) => img?.url === url),
        ) ?? fallbackColorway;

      const colorwayMeta = {
        color: matchedColorway?.color ?? item.color,
        name: matchedColorway?.name ?? "",
        colorHex: matchedColorway?.colorHex ?? item.colorHex,
      };

      return {
        url,
        listingId: matchedColorway?.listingId ?? item.listingId ?? item.id,
        productColorwayId: matchedColorway?.productColorwayId ?? item.primaryColorwayId ?? null,
        palette: getSneakerDotPalette(colorwayMeta),
        accentColor: getSneakerAccentColor(
          [colorwayMeta.color, colorwayMeta.name].filter(Boolean).join(" "),
          colorwayMeta.colorHex,
        ),
      };
    });
  }, [item]);

  const images = useMemo(() => slides.map((slide) => slide.url), [slides]);

  const [slideIndex, setSlideIndex] = useState(0);
  const [prevItemId, setPrevItemId] = useState(item?.id);
  if (item?.id !== prevItemId) { setPrevItemId(item?.id); setSlideIndex(0); }
  const safeSlideIndex = images.length > 0 ? slideIndex % images.length : 0;
  const currentImageSrc = images[safeSlideIndex] ?? null;
  const hasMultiple = images.length > 1;

  // Key image load/error state by URL and compare by value (imagesKey) rather than array reference
  // so parent re-fetches with identical URLs never wipe load state and hide already-loaded images.
  const imagesKey = images.join("|");
  const [loadedUrls, setLoadedUrls] = useState({});
  const [errorUrls, setErrorUrls] = useState({});
  const [prevImagesKey, setPrevImagesKey] = useState(imagesKey);
  if (imagesKey !== prevImagesKey) {
    setPrevImagesKey(imagesKey);
    setSlideIndex(0);
  }
  const isCurrentLoaded = Boolean(currentImageSrc && loadedUrls[currentImageSrc]);
  const hasCurrentError = Boolean(currentImageSrc && errorUrls[currentImageSrc]);

  const markImageLoaded = useCallback((url) => {
    if (!url) return;
    setLoadedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  }, []);

  const handleImageRef = useCallback((node) => {
    if (!node || !node.complete || !currentImageSrc) return;
    if (node.naturalWidth > 0) {
      markImageLoaded(currentImageSrc);
    } else {
      setErrorUrls((prev) => (prev[currentImageSrc] ? prev : { ...prev, [currentImageSrc]: true }));
      markImageLoaded(currentImageSrc);
    }
  }, [currentImageSrc, markImageLoaded]);

  // Touch swipe: record X on touchstart, compare on touchend.
  // >40px delta triggers prev/next. Keeps images isolated per card.
  const touchStartX = useRef(null);
  const handleTouchStart = (e) => { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta < 0) setSlideIndex((i) => (i + 1) % images.length);
    else setSlideIndex((i) => (i - 1 + images.length) % images.length);
  };

  const saleExpiryMs = useMemo(() => getSaleExpiryTimestamp(item), [item]);
  const [prevExpiryMs, setPrevExpiryMs] = useState(saleExpiryMs);
  const [isPromoExpired, setIsPromoExpired] = useState(() =>
    saleExpiryMs ? saleExpiryMs <= Date.now() : false,
  );
  const [expiredLive, setExpiredLive] = useState(false);
  if (saleExpiryMs !== prevExpiryMs) {
    setPrevExpiryMs(saleExpiryMs); setIsPromoExpired(false); setExpiredLive(false);
  }
  const handlePromoExpire = useCallback(() => {
    setIsPromoExpired(true); setExpiredLive(true);
  }, []);

  const [cartStatus, setCartStatus] = useState("idle");
  const addedTimerRef = useRef(null);
  useEffect(() => () => { if (addedTimerRef.current) clearTimeout(addedTimerRef.current); }, []);

  const outOfStock = useMemo(() => isSneakerOutOfStock(item), [item]);
  const pricing = useMemo(() => getSneakerPricing(item, isPromoExpired), [item, isPromoExpired]);
  const saleBadgeConfig = useMemo(() => getSaleBadgeConfig(item, { isPromoExpired }), [item, isPromoExpired]);
  // Sends the selected listing's available inventory record to the cart action, as required by the normalized cart schema.
  const handleAddToCart = async () => {
    if (!item || outOfStock || cartStatus !== "idle") return;
    setCartStatus("adding");
    try {
      if (onAddToCart) { await onAddToCart(item); }
      else {
        const currentSlide = slides[safeSlideIndex] ?? null;
        const inventory =
          item.inventoryOptions?.find(
            (option) =>
              option.quantity > 0 &&
              currentSlide?.productColorwayId &&
              option.productColorwayId === currentSlide.productColorwayId,
          ) ??
          item.inventoryOptions?.find((option) => option.quantity > 0);
        if (!inventory) throw new Error("Choose an available size and colorway.");
        const fd = new FormData();
        fd.set("inventoryId", String(inventory.inventoryId));
        await addToCart(fd);
      }
      // Ask the floating navbar to reload the server-backed cart quantity.
      window.dispatchEvent(new Event("kickflow:cart-updated"));
      setCartStatus("added");
      SuccessAlert(`${item.name} added to your cart.`);
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
      addedTimerRef.current = setTimeout(() => setCartStatus("idle"), 1800);
    } catch (err) { setCartStatus("idle"); ErrorAlert(err?.message || "Unable to add to cart."); }
  };

  if (!item) return null;
  const isLowStock = !outOfStock && typeof item.numRemaining === "number" && item.numRemaining > 0 && item.numRemaining <= 5;
  const showCountdownBar = saleExpiryMs !== null && (!isPromoExpired || expiredLive);
  const unoptimized = shouldUnoptimizeImage(currentImageSrc);
  const activeSlide = slides[safeSlideIndex] ?? null;
  const cardAccentColor = activeSlide?.accentColor ?? getSneakerAccentColor(item.color, item.colorHex);

  return (
    <article data-slot="sneaker-card" data-product-id={item.id}
      style={{ "--card-accent-color": cardAccentColor }}
      className={cn("group relative flex h-full flex-col gap-1.5 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)]", className)}
    >
      {/* Media stage — overflow-hidden clips the zoom so it never bleeds to neighbours */}
      <div onClick={() => router.push(buildSneakerDetailHref(item, activeSlide))} className="relative aspect-[4/3] w-full shrink-0 cursor-pointer overflow-hidden rounded-xl bg-[#f4f4f6] shadow-[0_8px_22px_-16px_rgba(0,0,0,0.45)]"
        onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(255,255,255,0.65)_0%,rgba(228,228,233,0.55)_100%)]" />

        {/* Sale badge — icon only by default, label expands on hover via GSAP inside SaleBadge */}
        {saleBadgeConfig ? (
          <div className="absolute top-3 left-3 z-10 max-w-[calc(100%-4.5rem)]">
            <SaleBadge config={saleBadgeConfig} />
          </div>
        ) : null}

        {/* Bookmark — hidden by default, revealed smoothly on card hover/focus */}
        <div className="pointer-events-none absolute top-3 right-3 z-10 flex items-center rounded-lg border-0 bg-neutral-950/75 px-2 py-1 opacity-0 backdrop-blur-md transition-all duration-200 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 hover:bg-neutral-950/88"
          onClick={(e) => e.stopPropagation()}>
          <BookmarkSneaker
            containerClassName="flex items-center justify-center cursor-pointer"
            className="size-[18px] transition-transform duration-200 hover:scale-110"
            fillBookmarkicon="var(--color-brand-active)"
            sneakerWishlist={Boolean(item.wishlist)}
            sneakerID={item.productId ?? item.id}
            onToggle={onBookmarkToggle}
          />
        </div>

        {/* Countdown timer pill — bottom-left inside the sneaker image container */}
        {showCountdownBar ? (
          <div
            className={cn(
              "absolute left-3 z-[11] max-w-[calc(100%-1.5rem)]",
              outOfStock ? "bottom-9" : "bottom-3",
            )}
          >
            <SaleCountdown
              key={saleExpiryMs}
              expiresAt={saleExpiryMs}
              onExpire={handlePromoExpire}
              showExpiredState={expiredLive}
            />
          </div>
        ) : null}

        {currentImageSrc && !isCurrentLoaded && !hasCurrentError ? (
          <Skeleton aria-label="Loading" className="absolute inset-0 z-[1] rounded-none bg-neutral-200/90" />
        ) : null}

        {currentImageSrc && !hasCurrentError ? (
          <div className="relative h-full w-full">
            <Image
              key={`${item.id}-${safeSlideIndex}-${currentImageSrc}`}
              ref={handleImageRef}
              src={currentImageSrc}
              alt={item.name ? `${item.name} view ${safeSlideIndex + 1}` : "KickFlow sneaker"}
              fill
              priority={priority && safeSlideIndex === 0}
              unoptimized={unoptimized}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              onLoad={() => markImageLoaded(currentImageSrc)}
              onError={() => {
                setErrorUrls((prev) => (prev[currentImageSrc] ? prev : { ...prev, [currentImageSrc]: true }));
                markImageLoaded(currentImageSrc);
              }}
              className={cn(
                "h-full w-full object-cover object-center transition-all duration-500 ease-out group-hover:scale-[1.045]",
                isCurrentLoaded ? "opacity-100" : "opacity-0",
                outOfStock && "grayscale-[35%] opacity-75",
              )}
            />
          </div>
        ) : (
          <div className="relative z-[2] flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
            <div className="flex size-11 items-center justify-center rounded-full border border-neutral-300 bg-white/80">
              <ImageOff className="size-5 text-neutral-500" aria-hidden="true" />
            </div>
            <span className="text-xs font-medium tracking-wide uppercase text-neutral-500">Image unavailable</span>
          </div>
        )}

        {hasMultiple ? (<>
          <button type="button" aria-label="Previous image"
            onClick={(e) => { e.stopPropagation(); setSlideIndex((i) => (i - 1 + images.length) % images.length); }}
            className="absolute left-1.5 top-1/2 z-10 -translate-y-1/2 flex size-8 items-center justify-center rounded-full bg-transparent text-(--color-brand) opacity-0 transition-all duration-200 group-hover:opacity-100 hover:scale-110 hover:text-(--color-brand-hover) focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)">
            <ChevronLeft className="size-5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]" strokeWidth={2.75} />
          </button>
          <button type="button" aria-label="Next image"
            onClick={(e) => { e.stopPropagation(); setSlideIndex((i) => (i + 1) % images.length); }}
            className="absolute right-1.5 top-1/2 z-10 -translate-y-1/2 flex size-8 items-center justify-center rounded-full bg-transparent text-(--color-brand) opacity-0 transition-all duration-200 group-hover:opacity-100 hover:scale-110 hover:text-(--color-brand-hover) focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand)">
            <ChevronRight className="size-5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]" strokeWidth={2.75} />
          </button>
          <div className={cn("pointer-events-none absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/25 px-2 py-1 opacity-0 backdrop-blur-[2px] transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100", outOfStock ? "bottom-8" : "bottom-3")}>
            {slides.map((slide, i) => {
              const isActive = i === safeSlideIndex;
              // Use the active slide's colorway palette (or per-slide colorway when slides represent distinct variants)
              const dotPalette = slide.palette;
              return (
                <button
                  key={slide.url}
                  type="button"
                  aria-label={`Image ${i + 1}`}
                  onClick={(e) => { e.stopPropagation(); setSlideIndex(i); }}
                  aria-current={isActive ? "true" : undefined}
                  className={cn(
                    "size-1.5 rounded-full border transition-all duration-200",
                    isActive ? "scale-125 shadow-[0_0_6px_rgba(0,0,0,0.35)]" : "opacity-85 hover:scale-110 hover:opacity-100",
                  )}
                  style={{
                    backgroundColor: isActive ? dotPalette.activeBg : dotPalette.inactiveBg,
                    borderColor: isActive ? dotPalette.activeBorder : dotPalette.inactiveBorder,
                  }}
                />
              );
            })}
          </div>
        </>) : null}

        {outOfStock ? (
          <div className="absolute inset-x-0 bottom-0 z-[5] bg-neutral-950/80 py-1.5 text-center text-[11px] font-semibold tracking-[0.12em] uppercase text-neutral-200 backdrop-blur-sm">Sold Out</div>
        ) : null}
      </div>

      {/* The information panel is a separate surface; the parent gap exposes the page background. */}
      <div onClick={() => router.push(buildSneakerDetailHref(item, activeSlide))} className="flex min-w-0 flex-1 cursor-pointer flex-col overflow-hidden rounded-xl border border-(--color-border) bg-(--color-surface-secondary) shadow-[0_8px_22px_-18px_rgba(0,0,0,0.5)]">
      <div className="flex flex-1 flex-col gap-2.5 p-4 sm:p-5">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px]">
          <span className="min-w-0 flex-1 truncate font-semibold uppercase text-(--color-text-muted)">{item.brand||"KickFlow"}</span>
          {isLowStock ? (
            <span className="inline-flex shrink-0 items-center rounded-full border border-(--color-warning)/30 bg-(--color-warning)/10 px-2 py-1 text-[10px] font-semibold leading-none text-(--color-warning)">Only {item.numRemaining} left</span>
          ) : item.category ? (
            <span className="shrink-0 text-(--color-text-disabled)">{item.category}</span>
          ) : null}
        </div>
        <h3 title={item.name} className="line-clamp-2 min-h-[2.75rem] break-words text-base font-bold leading-snug tracking-tight text-(--color-text-primary) sm:text-lg">
          {item.name}
        </h3>
        <div className="mt-auto flex flex-col gap-3 border-t border-(--color-border)/70 pt-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <span data-slot="current-price" className={cn("text-[15px] font-semibold tracking-tight tabular-nums sm:text-base", pricing.isOnSale ? "text-(--color-brand)" : "text-(--color-text-secondary)")}>
                {formatZarPrice(pricing.discountedPrice)}
              </span>
              {pricing.isOnSale ? (
                <span data-slot="original-price" className="text-xs font-medium text-(--color-text-muted) line-through tabular-nums sm:text-sm">
                  {formatZarPrice(pricing.originalPrice)}
                </span>
              ) : null}
            </div>
            {pricing.isOnSale && pricing.discountPercent > 0 ? (
              <span data-slot="discount-percent" className="inline-flex items-center rounded-md border border-(--color-success)/30 bg-(--color-success)/12 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-(--color-success) tabular-nums">
                -{pricing.discountPercent}%
              </span>
            ) : null}
          </div>
          {showAddToCart && <Button type="button" disabled={outOfStock || cartStatus !== "idle"} onClick={(e)=>{e.stopPropagation();handleAddToCart();}} aria-busy={cartStatus === "adding"}
            className={cn("h-10 w-full cursor-pointer rounded-lg text-sm font-semibold tracking-wide transition-all duration-200 sm:h-11",
              cartStatus==="added" ? "bg-(--color-success) text-white hover:bg-(--color-success) disabled:opacity-100"
              : outOfStock ? "bg-(--color-surface-card) text-(--color-text-disabled) hover:bg-(--color-surface-card)"
              : "bg-(--color-brand) text-white shadow-[0_2px_10px_rgba(124,58,237,0.28)] hover:bg-(--color-brand-hover) active:bg-(--color-brand-active)"
            )}>
            {outOfStock ? <span>Out of Stock</span>
              : cartStatus==="adding" ? <><Loader2 className="size-4 animate-spin" /><span>Adding...</span></>
              : cartStatus==="added" ? <><Check className="size-4" /><span>Added to Cart</span></>
              : <><ShoppingBag className="size-4" /><span>Add to Cart</span></>}
          </Button>}
        </div>
      </div>
      </div>
    </article>
  );
}
