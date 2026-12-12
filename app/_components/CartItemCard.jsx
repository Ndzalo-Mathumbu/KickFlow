"use client";

import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ImageOff,
  Loader2,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { useRef, useState } from "react";
import { formatZarPrice } from "@/app/_lib/sneaker-card-utils";
import { cn } from "@/app/_lib/utils";
import BookmarkSneaker from "./Bookmark";

const SWIPE_REVEAL_PX = 86;
const SWIPE_THRESHOLD_PX = 42;

// Renders the selected colorway image with cascading fallback across available listing photos.
function CartThumbnail({ src, images = [], alt }) {
  const candidates = [];
  if (src) candidates.push(src);
  for (const url of images) {
    if (url && !candidates.includes(url)) candidates.push(url);
  }

  const [candidateIndex, setCandidateIndex] = useState(0);
  const activeSrc = candidates[candidateIndex] ?? null;

  if (!activeSrc) {
    return (
      <div className="flex size-full flex-col items-center justify-center gap-1 bg-(--color-surface-card) text-(--color-text-muted)">
        <ImageOff className="size-5 opacity-60" aria-hidden="true" />
      </div>
    );
  }

  return (
    <Image
      key={activeSrc}
      src={activeSrc}
      alt={alt}
      fill
      unoptimized
      sizes="96px"
      onError={() => setCandidateIndex((idx) => idx + 1)}
      className="object-cover object-center transition-transform duration-300 ease-out group-hover/thumb:scale-[1.04]"
    />
  );
}

// Displays one cart item card with reference-inspired swipe-to-delete, compact pill quantity stepper, pricing, and Shop-matched bookmark toggle.
export default function CartItemCard({
  item,
  busy = false,
  onChangeQuantity,
  onRemove,
  onWishlistToggle,
}) {
  const [swipeOpen, setSwipeOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const gestureRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    baseOffset: 0,
    lockedHorizontal: false,
  });

  const translateX = isDragging ? dragOffset : swipeOpen ? -SWIPE_REVEAL_PX : 0;

  const beginSwipe = (clientX, clientY) => {
    if (busy) return;
    gestureRef.current = {
      active: true,
      startX: clientX,
      startY: clientY,
      baseOffset: swipeOpen ? -SWIPE_REVEAL_PX : 0,
      lockedHorizontal: false,
    };
  };

  const moveSwipe = (clientX, clientY) => {
    const g = gestureRef.current;
    if (!g.active) return;

    const deltaX = clientX - g.startX;
    const deltaY = clientY - g.startY;

    if (!g.lockedHorizontal) {
      if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 10) {
        g.active = false;
        return;
      }
      if (Math.abs(deltaX) > 10) {
        g.lockedHorizontal = true;
        setIsDragging(true);
      } else {
        return;
      }
    }

    const rawOffset = g.baseOffset + deltaX;
    const clamped = Math.max(-SWIPE_REVEAL_PX - 12, Math.min(0, rawOffset));
    setDragOffset(clamped);
  };

  const endSwipe = () => {
    const g = gestureRef.current;
    if (!g.active) return;
    g.active = false;

    if (g.lockedHorizontal) {
      const shouldOpen = dragOffset <= -SWIPE_THRESHOLD_PX;
      setSwipeOpen(shouldOpen);
      setIsDragging(false);
      setDragOffset(shouldOpen ? -SWIPE_REVEAL_PX : 0);
    }
  };

  const handleDecrement = () => {
    if (busy) return;
    if (item.quantity <= 1) {
      setConfirmRemove(true);
      return;
    }
    setConfirmRemove(false);
    onChangeQuantity(item, item.quantity - 1);
  };

  const handleIncrement = () => {
    if (busy) return;
    setConfirmRemove(false);
    onChangeQuantity(item, item.quantity + 1);
  };

  const atStockLimit = item.quantity >= item.availableStock;

  return (
    <div className="relative shrink-0 overflow-hidden rounded-2xl">
      {/* Revealed soft-red swipe-to-delete button tucked behind the right edge */}
      <div
        className={cn(
          "absolute inset-y-0 right-0 flex w-[82px] items-stretch p-0.5 transition-opacity duration-200",
          swipeOpen || isDragging ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setSwipeOpen(false);
            onRemove(item);
          }}
          aria-label={`Remove ${item.productName} from cart`}
          className="flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-red-400/35 bg-red-500/20 text-red-300 transition hover:bg-red-500/30 hover:text-red-200 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 className="size-5" aria-hidden="true" />
          )}
          <span className="text-[10px] font-semibold uppercase tracking-wider">Remove</span>
        </button>
      </div>

      {/* Foreground dark-glass cart item card */}
      <article
        style={{
          transform: `translate3d(${translateX}px, 0, 0)`,
          transition: isDragging
            ? "none"
            : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        onTouchStart={(event) => {
          if (event.touches.length === 1) {
            beginSwipe(event.touches[0].clientX, event.touches[0].clientY);
          }
        }}
        onTouchMove={(event) => {
          if (event.touches.length === 1) {
            moveSwipe(event.touches[0].clientX, event.touches[0].clientY);
          }
        }}
        onTouchEnd={endSwipe}
        onTouchCancel={endSwipe}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse" && !event.target.closest("button, a")) {
            beginSwipe(event.clientX, event.clientY);
          }
        }}
        onPointerMove={(event) => {
          if (event.pointerType === "mouse") {
            moveSwipe(event.clientX, event.clientY);
          }
        }}
        onPointerUp={endSwipe}
        onPointerCancel={endSwipe}
        className={cn(
          "relative z-10 flex items-stretch gap-4 rounded-2xl border bg-[#131318]/92 p-4 shadow-[0_14px_34px_-24px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:gap-5 sm:p-5",
          item.isUnavailable || item.exceedsStock
            ? "border-amber-500/45"
            : "border-white/[0.08] hover:border-(--color-brand)/40",
        )}
      >
        {/* Left: Rounded-square sneaker thumbnail */}
        <Link
          href={item.href}
          className="group/thumb relative size-[84px] shrink-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#f4f4f6] sm:size-24"
        >
          <CartThumbnail
            src={item.imageUrl}
            images={item.images}
            alt={`${item.brand} ${item.productName} (${item.colorwayName})`}
          />
          {item.isOnSale && item.discountPercent > 0 && (
            <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-(--color-brand) px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white shadow">
              -{item.discountPercent}%
            </span>
          )}
        </Link>

        {/* Middle: Sneaker details + compact pill quantity selector */}
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-(--color-text-muted)">
              {item.brand}
            </p>
            <Link
              href={item.href}
              className="mt-0.5 block truncate text-sm font-semibold tracking-tight text-(--color-text-primary) transition-colors hover:text-(--color-brand-hover) sm:text-[15px]"
            >
              {item.productName}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-(--color-text-muted)">
              <span className="inline-flex items-center gap-1.5">
                {item.colorHex && (
                  <span
                    aria-hidden="true"
                    className="inline-block size-2.5 shrink-0 rounded-full border border-white/25"
                    style={{ backgroundColor: item.colorHex }}
                  />
                )}
                <span className="truncate max-w-[140px] sm:max-w-[180px]">
                  {item.colorwayName}
                </span>
              </span>
              <span aria-hidden="true" className="opacity-40">
                ·
              </span>
              <span className="font-medium text-(--color-text-secondary)">
                UK {item.size}
              </span>
              <span aria-hidden="true" className="hidden opacity-40 sm:inline">
                ·
              </span>
              <Link
                href={`/store/${item.sellerStoreSlug}`}
                className="hidden truncate transition-colors hover:text-(--color-brand-hover) hover:underline sm:inline"
              >
                {item.sellerStoreName}
              </Link>
            </div>
          </div>

          {/* Stock alerts when unavailable or exceeding stock */}
          {(item.isUnavailable || item.exceedsStock) && (
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>
                {item.isUnavailable
                  ? "This listing or size is no longer available."
                  : `Only ${item.availableStock} ${
                      item.availableStock === 1 ? "pair" : "pairs"
                    } available in this size.`}
              </span>
            </p>
          )}

          {/* Compact rounded pill quantity stepper + optional remove confirmation */}
          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            {confirmRemove ? (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-red-400/35 bg-red-500/12 px-2.5 py-1 text-[11px]">
                <span className="font-medium text-red-200">Remove pair?</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setConfirmRemove(false);
                    onRemove(item);
                  }}
                  className="cursor-pointer rounded-full bg-red-500/80 px-2 py-0.5 text-[10px] font-semibold text-white transition hover:bg-red-500 disabled:opacity-50"
                >
                  Remove
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmRemove(false)}
                  className="cursor-pointer rounded-full px-1.5 py-0.5 text-[10px] font-medium text-(--color-text-secondary) transition hover:text-(--color-text-primary)"
                >
                  Keep
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.04] p-0.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDecrement}
                  aria-label={`Decrease quantity for ${item.productName}`}
                  className="grid size-7 cursor-pointer place-items-center rounded-full text-(--color-text-secondary) transition hover:bg-white/[0.08] hover:text-(--color-text-primary) disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus className="size-3.5" aria-hidden="true" />
                </button>
                <span
                  aria-live="polite"
                  className="min-w-6 text-center text-xs font-semibold tabular-nums text-(--color-text-primary)"
                >
                  {busy ? (
                    <Loader2 className="mx-auto size-3.5 animate-spin text-(--color-brand-hover)" />
                  ) : (
                    item.quantity
                  )}
                </span>
                <button
                  type="button"
                  disabled={busy || item.isUnavailable}
                  onClick={handleIncrement}
                  aria-label={`Increase quantity for ${item.productName}`}
                  title={
                    atStockLimit
                      ? `Only ${item.availableStock} ${
                          item.availableStock === 1 ? "pair" : "pairs"
                        } available in this size`
                      : "Increase quantity"
                  }
                  className={cn(
                    "grid size-7 cursor-pointer place-items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-40",
                    atStockLimit
                      ? "text-(--color-text-disabled) hover:bg-white/[0.04]"
                      : "text-(--color-text-secondary) hover:bg-white/[0.08] hover:text-(--color-text-primary)",
                  )}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {!item.isUnavailable && item.availableStock <= 3 && !item.exceedsStock && (
              <span className="text-[11px] text-(--color-text-muted)">
                {item.availableStock} left in stock
              </span>
            )}
          </div>
        </div>

        {/* Right: Pricing (top-right) + Wishlist & Desktop Remove controls (bottom-right) */}
        <div className="flex shrink-0 flex-col items-end justify-between gap-2 text-right">
          <div className="space-y-0.5">
            <p className="text-sm font-bold tabular-nums text-(--color-text-primary) sm:text-base">
              {formatZarPrice(item.lineTotalCents / 100)}
            </p>
            {item.isOnSale && (
              <p className="text-xs tabular-nums text-(--color-text-muted) line-through">
                {formatZarPrice(item.originalLineTotalCents / 100)}
              </p>
            )}
            {item.quantity > 1 && (
              <p className="text-[10px] tabular-nums text-(--color-text-muted)">
                {formatZarPrice(item.unitPriceCents / 100)} each
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {/* Bookmark button styled identically to the neighbouring bin button */}
            <div
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "grid size-8 place-items-center rounded-lg border transition",
                item.isWishlisted
                  ? "border-(--color-brand)/45 bg-(--color-brand)/15"
                  : "border-white/[0.08] bg-white/[0.03] hover:border-(--color-brand)/45 hover:bg-(--color-brand)/15",
              )}
            >
              <BookmarkSneaker
                iconOnly
                containerClassName="flex size-full items-center justify-center cursor-pointer"
                className="size-3.5 transition-transform duration-200 hover:scale-110"
                fillBookmarkicon="var(--color-brand-active)"
                sneakerWishlist={Boolean(item.isWishlisted)}
                sneakerID={item.productId}
                onToggle={(isNowBookmarked) =>
                  onWishlistToggle?.(item, Boolean(isNowBookmarked))
                }
              />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => onRemove(item)}
              aria-label={`Remove ${item.productName} from cart`}
              title="Remove from cart"
              className="grid size-8 cursor-pointer place-items-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-(--color-text-muted) transition hover:border-red-400/45 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-50"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
