"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, ImageOff, Loader2, ShoppingBag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { addToCart } from "@/app/_lib/actions";
import {
  buildSneakerDetailHref,
  formatZarPrice,
  getPrimarySneakerImage,
  getSneakerPricing,
  isSneakerOutOfStock,
} from "@/app/_lib/sneaker-card-utils";
import { cn } from "@/app/_lib/utils";
import BookmarkSneaker from "./Bookmark";
import { ErrorAlert, SuccessAlert } from "./Notifications";

const PRICE_FLIP_INTERVAL_MS = 35_000;

// Compact recommendation card for /cart with 35s periodic + hover 3D price-to-Add-to-Cart flip.
export default function CartRecommendedCard({ product }) {
  const imagePool = Array.isArray(product?.image)
    ? product.image.filter((url) => typeof url === "string" && url.trim().length > 0)
    : getPrimarySneakerImage(product)
      ? [getPrimarySneakerImage(product)]
      : [];

  const [imageIndex, setImageIndex] = useState(0);
  const [isAutoFlipped, setIsAutoFlipped] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [cartStatus, setCartStatus] = useState("idle");
  const addedTimerRef = useRef(null);

  // Flip between price and Add to Cart every 35 seconds automatically.
  useEffect(() => {
    const intervalId = setInterval(() => {
      setIsAutoFlipped((prev) => !prev);
    }, PRICE_FLIP_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    };
  }, []);

  if (!product) return null;

  const activeImage = imagePool[imageIndex] ?? null;
  const pricing = getSneakerPricing(product);
  const outOfStock = isSneakerOutOfStock(product);
  const detailHref = buildSneakerDetailHref(product);
  const showAddToCart = !outOfStock && (isHovered || isAutoFlipped || cartStatus !== "idle");

  const handleAddToCart = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (outOfStock || cartStatus !== "idle") return;

    const inventory = product.inventoryOptions?.find((option) => option.quantity > 0);
    if (!inventory) {
      ErrorAlert("Choose an available size and colorway.");
      return;
    }

    setCartStatus("adding");
    try {
      const fd = new FormData();
      fd.set("inventoryId", String(inventory.inventoryId));
      await addToCart(fd);
      window.dispatchEvent(new Event("kickflow:cart-updated"));
      setCartStatus("added");
      SuccessAlert(`${product.name} added to your cart.`);
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
      addedTimerRef.current = setTimeout(() => setCartStatus("idle"), 1800);
    } catch (error) {
      setCartStatus("idle");
      ErrorAlert(error?.message || "Unable to add to cart.");
    }
  };

  return (
    <article
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsHovered(false);
        }
      }}
      className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#131318]/88 transition-all duration-200 hover:-translate-y-0.5 hover:border-(--color-brand)/45"
    >
      {/* Compact Image Container */}
      <div className="relative aspect-[16/11] w-full shrink-0 overflow-hidden bg-[#f4f4f6]">
        <Link href={detailHref} className="block size-full">
          {activeImage ? (
            <Image
              key={activeImage}
              src={activeImage}
              alt={`${product.brand ?? ""} ${product.name ?? "Sneaker"}`.trim()}
              fill
              unoptimized
              sizes="(max-width: 640px) 48vw, (max-width: 1024px) 25vw, 240px"
              onError={() => setImageIndex((idx) => idx + 1)}
              className="object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-(--color-surface-card) text-(--color-text-muted)">
              <ImageOff className="size-4 opacity-60" aria-hidden="true" />
            </div>
          )}
        </Link>

        {/* Compact Discount Badge */}
        {pricing.isOnSale && pricing.discountPercent > 0 && (
          <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-(--color-brand) px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white shadow">
            -{pricing.discountPercent}%
          </span>
        )}

        {/* Exact Shop Bookmark Icon (scaled down proportionally, hover-revealed) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-none absolute right-2 top-2 z-10 flex items-center rounded-md bg-neutral-950/75 p-1 opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 hover:bg-neutral-950/90"
        >
          <BookmarkSneaker
            iconOnly
            containerClassName="flex items-center justify-center cursor-pointer"
            className="size-3.5 transition-transform duration-200 hover:scale-110"
            fillBookmarkicon="var(--color-brand-active)"
            sneakerWishlist={Boolean(product.wishlist)}
            sneakerID={product.productId ?? product.id}
          />
        </div>
      </div>

      {/* Compact Scaled-Down Metadata & 3D Flip Price / Add-to-Cart Footer */}
      <div className="flex flex-1 flex-col justify-between gap-2 p-2.5 sm:p-3">
        <div className="min-w-0 space-y-0.5">
          <p className="truncate text-[9px] font-semibold uppercase tracking-[0.14em] text-(--color-text-muted)">
            {product.brand}
          </p>
          <Link
            href={detailHref}
            className="block truncate text-xs font-semibold tracking-tight text-(--color-text-primary) transition-colors hover:text-(--color-brand-hover)"
          >
            {product.name}
          </Link>
        </div>

        {/* 3D Flip Slot: Price Face <-> Add to Cart Button Face (every 35s & on hover) */}
        <div className="relative h-7 w-full [perspective:700px]">
          <div
            style={{ transformStyle: "preserve-3d" }}
            className={cn(
              "relative size-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              showAddToCart ? "[transform:rotateX(180deg)]" : "[transform:rotateX(0deg)]",
            )}
          >
            {/* Front Face: Price & Availability */}
            <div
              style={{ backfaceVisibility: "hidden" }}
              className="absolute inset-0 flex items-center justify-between gap-1.5"
            >
              <div className="flex min-w-0 items-baseline gap-1.5">
                <span className="text-xs font-bold tabular-nums text-(--color-text-primary)">
                  {formatZarPrice(pricing.discountedPrice)}
                </span>
                {pricing.isOnSale && (
                  <span className="truncate text-[10px] tabular-nums text-(--color-text-muted) line-through">
                    {formatZarPrice(pricing.originalPrice)}
                  </span>
                )}
              </div>
              <span
                className={
                  outOfStock
                    ? "shrink-0 text-[9px] font-medium text-red-300"
                    : "shrink-0 text-[9px] font-medium text-emerald-300/90"
                }
              >
                {outOfStock ? "Sold out" : "In stock"}
              </span>
            </div>

            {/* Back Face: Compact Add to Cart Button */}
            <div
              style={{
                backfaceVisibility: "hidden",
                transform: "rotateX(180deg)",
              }}
              className="absolute inset-0 flex items-center"
            >
              <button
                type="button"
                disabled={outOfStock || cartStatus !== "idle"}
                onClick={handleAddToCart}
                tabIndex={showAddToCart ? 0 : -1}
                className={cn(
                  "flex h-7 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full text-[10px] font-semibold uppercase tracking-[0.1em] text-white transition disabled:cursor-not-allowed",
                  cartStatus === "added"
                    ? "bg-emerald-600"
                    : "bg-(--color-brand) hover:bg-(--color-brand-hover)",
                )}
              >
                {cartStatus === "adding" ? (
                  <>
                    <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                    <span>Adding...</span>
                  </>
                ) : cartStatus === "added" ? (
                  <>
                    <Check className="size-3" aria-hidden="true" />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="size-3" aria-hidden="true" />
                    <span>Add to Cart</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
