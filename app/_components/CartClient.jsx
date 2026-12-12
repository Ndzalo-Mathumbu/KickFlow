"use client";

import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ShoppingBag,
  Store,
  Tag,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyCartCoupon,
  createCartAddress,
  getCartSnapshotAction,
  removeCartCoupon,
  removeCartItem,
  selectCartAddress,
  startCartCheckout,
  updateCartItemQuantity,
} from "@/app/_lib/actions";
import { formatZarPrice } from "@/app/_lib/sneaker-card-utils";
import { nikeShoe } from "@/AwsS3Files";
import CartDeliveryAddressCard from "./CartDeliveryAddressCard";
import CartElasticScrollArea from "./CartElasticScrollArea";
import CartItemCard from "./CartItemCard";
import CartOrderSummaryCard from "./CartOrderSummaryCard";
import CartPromoCodeCard from "./CartPromoCodeCard";
import CartRecommendedCard from "./CartRecommendedCard";
import { ErrorAlert, SuccessAlert } from "./Notifications";

function dispatchCartCountRefresh() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("kickflow:cart-updated"));
  }
}

// Formats "{firstName}'s Cart" for signed-in buyers, falling back to "Your Cart" when signed out.
function getCartHeading(userFirstName, isAuthenticated) {
  if (isAuthenticated && userFirstName) {
    return `${userFirstName}'s Cart`;
  }
  return "Your Cart";
}

// Interactive multi-seller Cart client with equal-height scrollable desktop split, clickable seller links, and mobile /cart/summary handoff.
export default function CartClient({
  initialSnapshot,
  initialRecommendations = [],
  isAuthenticated = false,
}) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [recommendations, setRecommendations] = useState(initialRecommendations);
  const [pendingInventoryIds, setPendingInventoryIds] = useState(() => new Set());

  // Promo code state
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState(null);

  // Delivery location state
  const [addressDrawerOpen, setAddressDrawerOpen] = useState(false);
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);
  const [addressBusy, setAddressBusy] = useState(false);

  // Checkout state
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState(null);

  // Desktop equal-height sync: lock left column height to match the right Order Summary card on lg+
  const summaryCardRef = useRef(null);
  const [desktopSummaryHeight, setDesktopSummaryHeight] = useState(null);

  const appliedCodesRef = useRef([]);
  const appliedCodes = useMemo(
    () => (snapshot?.appliedCoupons ?? []).map((coupon) => coupon.code),
    [snapshot],
  );
  useEffect(() => {
    appliedCodesRef.current = appliedCodes;
  }, [appliedCodes]);

  // Measure the right-side Order Summary card height on desktop so the left column matches it exactly.
  useEffect(() => {
    const el = summaryCardRef.current;
    if (!el || typeof window === "undefined") return undefined;

    const mql = window.matchMedia("(min-width: 1024px)");
    const syncHeight = () => {
      if (!mql.matches) {
        setDesktopSummaryHeight(null);
        return;
      }
      const nextHeight = Math.round(el.getBoundingClientRect().height);
      if (nextHeight > 0) {
        setDesktopSummaryHeight(nextHeight);
      }
    };

    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(el);
    mql.addEventListener("change", syncHeight);

    return () => {
      observer.disconnect();
      mql.removeEventListener("change", syncHeight);
    };
  }, [snapshot?.distinctItemCount]);

  // Smoothly refresh cart snapshot when a recommended sneaker is added from below.
  const refreshCartFromServer = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const latest = await getCartSnapshotAction(appliedCodesRef.current);
      if (latest) {
        setSnapshot(latest);
        const inCartIds = new Set(latest.cartProductIds ?? []);
        setRecommendations((prev) =>
          prev.filter((rec) => !inCartIds.has(Number(rec.productId))),
        );
      }
    } catch {
      // Best-effort refresh.
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const handleExternalCartUpdate = () => refreshCartFromServer();
    window.addEventListener("kickflow:cart-updated", handleExternalCartUpdate);
    return () => window.removeEventListener("kickflow:cart-updated", handleExternalCartUpdate);
  }, [isAuthenticated, refreshCartFromServer]);

  const setInventoryBusy = (inventoryId, active) => {
    setPendingInventoryIds((prev) => {
      const next = new Set(prev);
      if (active) next.add(inventoryId);
      else next.delete(inventoryId);
      return next;
    });
  };

  const handleChangeQuantity = async (item, nextQuantity) => {
    if (pendingInventoryIds.has(item.inventoryId)) return;
    if (nextQuantity > item.availableStock) {
      ErrorAlert(
        `Only ${item.availableStock} ${
          item.availableStock === 1 ? "pair" : "pairs"
        } available in this size.`,
      );
      return;
    }

    setCheckoutError(null);
    setInventoryBusy(item.inventoryId, true);
    try {
      const result = await updateCartItemQuantity(
        item.inventoryId,
        nextQuantity,
        appliedCodes,
      );
      if (result.snapshot) {
        setSnapshot(result.snapshot);
        dispatchCartCountRefresh();
      }
      if (!result.ok) {
        ErrorAlert(result.error || "Could not update quantity.");
      } else if (result.removed) {
        SuccessAlert(`${item.productName} removed from your cart.`);
      }
    } catch (error) {
      ErrorAlert(error?.message || "Could not update quantity.");
    } finally {
      setInventoryBusy(item.inventoryId, false);
    }
  };

  const handleRemoveItem = async (item) => {
    if (pendingInventoryIds.has(item.inventoryId)) return;
    setCheckoutError(null);
    setInventoryBusy(item.inventoryId, true);
    try {
      const result = await removeCartItem(item.inventoryId, appliedCodes);
      if (result.snapshot) {
        setSnapshot(result.snapshot);
        dispatchCartCountRefresh();
      }
      if (result.ok) {
        SuccessAlert(`${item.productName} removed from your cart.`);
      } else {
        ErrorAlert(result.error || "Could not remove item.");
      }
    } catch (error) {
      ErrorAlert(error?.message || "Could not remove item.");
    } finally {
      setInventoryBusy(item.inventoryId, false);
    }
  };

  // Syncs local cart item wishlist state after BookmarkSneaker toggles WishlistItem on the server.
  const handleWishlistSynced = (item, isNowBookmarked) => {
    setSnapshot((current) => {
      if (!current) return current;
      return {
        ...current,
        sellerGroups: current.sellerGroups.map((group) => ({
          ...group,
          items: group.items.map((row) =>
            row.productId === item.productId
              ? { ...row, isWishlisted: Boolean(isNowBookmarked) }
              : row,
          ),
        })),
      };
    });
    SuccessAlert(
      isNowBookmarked
        ? `Saved ${item.productName} to your wishlist.`
        : `Removed ${item.productName} from your wishlist.`,
    );
  };

  const handleApplyCoupon = async (validatedCode) => {
    setCouponLoading(true);
    setCouponFeedback(null);
    setCheckoutError(null);
    try {
      const result = await applyCartCoupon(validatedCode, appliedCodes);
      if (result.snapshot) setSnapshot(result.snapshot);
      if (result.ok && result.appliedCoupon) {
        setCouponFeedback({
          type: "success",
          text: `${result.appliedCoupon.code} applied to ${result.appliedCoupon.sellerStoreName} (-${formatZarPrice(
            result.appliedCoupon.discountCents / 100,
          )}).`,
        });
        SuccessAlert(`Promo code ${result.appliedCoupon.code} applied.`);
      } else {
        setCouponFeedback({
          type: "error",
          text: result.error || "Promo code could not be applied.",
        });
      }
      return result;
    } catch (error) {
      const msg = error?.message || "Could not validate promo code.";
      setCouponFeedback({ type: "error", text: msg });
      return { ok: false, error: msg };
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = async (code) => {
    if (couponLoading) return;
    setCouponLoading(true);
    setCouponFeedback(null);
    try {
      const result = await removeCartCoupon(code, appliedCodes);
      if (result.snapshot) setSnapshot(result.snapshot);
      SuccessAlert(`Removed promo code ${code}.`);
    } catch (error) {
      ErrorAlert(error?.message || "Could not remove promo code.");
    } finally {
      setCouponLoading(false);
    }
  };

  const handleSelectAddress = async (addressId) => {
    if (addressBusy) return;
    setAddressBusy(true);
    setCheckoutError(null);
    try {
      const result = await selectCartAddress(addressId, appliedCodes);
      if (result.snapshot) setSnapshot(result.snapshot);
      if (result.ok) {
        setAddressDrawerOpen(false);
        SuccessAlert("Delivery address updated.");
      } else {
        ErrorAlert(result.error || "Could not update delivery address.");
      }
    } catch (error) {
      ErrorAlert(error?.message || "Could not update delivery address.");
    } finally {
      setAddressBusy(false);
    }
  };

  const handleCreateAddress = async (validatedAddress) => {
    if (addressBusy) return { ok: false };
    setAddressBusy(true);
    setCheckoutError(null);
    try {
      const result = await createCartAddress(validatedAddress, appliedCodes);
      if (result.snapshot) setSnapshot(result.snapshot);
      if (result.ok) {
        SuccessAlert("Delivery address saved and selected.");
      } else {
        ErrorAlert(result.error || "Could not save delivery address.");
      }
      return result;
    } catch (error) {
      const msg = error?.message || "Could not save delivery address.";
      ErrorAlert(msg);
      return { ok: false, error: msg };
    } finally {
      setAddressBusy(false);
    }
  };

  const handleProceedToCheckout = async () => {
    if (checkoutBusy || !snapshot) return;
    setCheckoutBusy(true);
    setCheckoutError(null);
    try {
      const result = await startCartCheckout(
        appliedCodes,
        snapshot.pricing.estimatedTotalCents,
      );
      if (result.snapshot) {
        setSnapshot(result.snapshot);
      }
      if (!result.ok) {
        setCheckoutError(result.error || "Unable to proceed to checkout.");
        if (result.needsAddress) {
          setAddressDrawerOpen(true);
          setShowNewAddressForm((snapshot.addresses ?? []).length === 0);
        }
        ErrorAlert(result.error || "Unable to proceed to checkout.");
        return;
      }
      window.location.assign(result.checkoutUrl);
    } catch (error) {
      const msg = error?.message || "Unable to start checkout right now.";
      setCheckoutError(msg);
      ErrorAlert(msg);
    } finally {
      setCheckoutBusy(false);
    }
  };

  const cartHeading = getCartHeading(snapshot?.userFirstName, isAuthenticated);

  // Unauthenticated view
  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-12 pb-28 pt-8 sm:px-2 sm:pt-10 lg:pb-16 lg:pt-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold tracking-tight text-(--color-text-primary) sm:text-3xl">
            Your Cart
          </h1>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#131318]/90 px-4 py-2 text-xs font-semibold text-(--color-text-secondary)">
            <ShoppingBag className="size-3.5 text-(--color-brand-hover)" aria-hidden="true" />
            <span>0 items in cart</span>
          </span>
        </div>

        <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#121218] via-[#171720] to-[#0a0a0e] px-6 py-14 text-center sm:px-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 h-56 w-56 -translate-x-1/2 rounded-full bg-(--color-brand)/20 blur-[95px]"
          />
          <div className="relative z-10 mx-auto flex max-w-md flex-col items-center">
            <div className="grid size-14 place-items-center rounded-2xl border border-(--color-brand)/35 bg-(--color-brand)/15 text-(--color-brand-hover)">
              <ShoppingBag className="size-6" aria-hidden="true" />
            </div>
            <h2 className="mt-5 text-xl font-bold tracking-tight text-(--color-text-primary)">
              Sign in to view your cart
            </h2>
            <p className="mt-2 text-sm leading-6 text-(--color-text-muted)">
              Sign in to access your persistent multi-seller cart, apply seller promo codes, and
              complete checkout securely.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/sign-in?callbackUrl=/cart"
                className="inline-flex h-11 items-center justify-center rounded-full bg-(--color-brand) px-7 text-xs font-semibold uppercase tracking-[0.14em] text-white shadow-[0_10px_28px_-8px_rgba(124,58,237,0.75)] transition hover:bg-(--color-brand-hover)"
              >
                Sign In
              </Link>
              <Link
                href="/shop"
                className="inline-flex h-11 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.03] px-6 text-xs font-semibold uppercase tracking-[0.14em] text-(--color-text-primary) transition hover:border-(--color-brand-hover) hover:text-(--color-brand-hover)"
              >
                Explore Sneakers
              </Link>
            </div>
          </div>
        </section>

        {recommendations.length > 0 && (
          <RecommendedRotationSection recommendations={recommendations} />
        )}
      </div>
    );
  }

  const hasItems = Boolean(snapshot && snapshot.distinctItemCount > 0);

  // Empty Cart State
  if (!hasItems) {
    return (
      <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-12 pb-28 pt-8 sm:px-2 sm:pt-10 lg:pb-16 lg:pt-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold tracking-tight text-(--color-text-primary) sm:text-3xl">
            {cartHeading}
          </h1>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#131318]/90 px-4 py-2 text-xs font-semibold text-(--color-text-secondary)">
            <ShoppingBag className="size-3.5 text-(--color-brand-hover)" aria-hidden="true" />
            <span>0 items in cart</span>
          </span>
        </div>

        <section
          aria-label="Empty cart"
          className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#121218] via-[#171720] to-[#0a0a0e] px-6 py-14 text-center sm:px-10"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--color-brand)/18 blur-[100px]"
          />
          <div className="relative z-10 mx-auto flex max-w-md flex-col items-center">
            <div className="relative mb-2 h-28 w-44">
              <Image
                src={nikeShoe}
                alt="KickFlow sneaker silhouette"
                fill
                unoptimized
                sizes="176px"
                className="-rotate-12 object-contain opacity-90 drop-shadow-[0_18px_24px_rgba(0,0,0,0.65)]"
              />
            </div>
            <h2 className="mt-3 text-xl font-bold tracking-tight text-(--color-text-primary) sm:text-2xl">
              Your cart is looking a little empty.
            </h2>
            <p className="mt-2 text-sm leading-6 text-(--color-text-muted)">
              Looks like you haven&apos;t added any sneakers yet. Find your next favourite pair.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/shop"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-(--color-brand) px-7 text-xs font-semibold uppercase tracking-[0.14em] text-white shadow-[0_10px_28px_-8px_rgba(124,58,237,0.75)] transition hover:bg-(--color-brand-hover)"
              >
                <span>Explore Sneakers</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/trending"
                className="inline-flex h-11 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.03] px-6 text-xs font-semibold uppercase tracking-[0.14em] text-(--color-text-primary) transition hover:border-(--color-brand-hover) hover:text-(--color-brand-hover)"
              >
                View Trending
              </Link>
            </div>
          </div>
        </section>

        {recommendations.length > 0 && (
          <RecommendedRotationSection recommendations={recommendations} />
        )}
      </div>
    );
  }

  const summaryHref =
    appliedCodes.length > 0
      ? `/cart/summary?coupons=${encodeURIComponent(appliedCodes.join(","))}`
      : "/cart/summary";

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-7 pb-44 pt-6 sm:px-3 sm:pt-8 lg:gap-8 lg:pb-16 lg:pt-8">
      {/* Top Cart Header: Heading on left; all three summary pills neatly lined up on the right */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight text-(--color-text-primary) sm:text-3xl">
          {cartHeading}
        </h1>

        <div className="flex flex-wrap items-center gap-2 text-xs sm:gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#131318]/90 px-3.5 py-1.5 font-medium text-(--color-text-primary)">
            <ShoppingBag className="size-3.5 text-(--color-brand-hover)" aria-hidden="true" />
            <span className="tabular-nums">
              {snapshot.totalPairCount}{" "}
              {snapshot.totalPairCount === 1 ? "pair in total" : "pairs in total"}
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-(--color-brand)/30 bg-(--color-brand)/12 px-3.5 py-1.5 font-medium text-violet-200">
            <Store className="size-3.5 text-(--color-brand-hover)" aria-hidden="true" />
            <span>
              From {snapshot.uniqueSellerCount}{" "}
              {snapshot.uniqueSellerCount === 1 ? "seller" : "different sellers"}
            </span>
          </span>

          <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#131318]/90 px-3.5 py-1.5 font-semibold text-(--color-text-primary) shadow-[0_12px_28px_-18px_rgba(0,0,0,0.9)] backdrop-blur-xl">
            <span
              aria-hidden="true"
              className="inline-block size-2 rounded-full bg-(--color-brand-hover)"
            />
            <span className="tabular-nums">
              {snapshot.distinctItemCount}{" "}
              {snapshot.distinctItemCount === 1 ? "item in cart" : "items in cart"}
            </span>
          </span>
        </div>
      </header>

      {/* Main Split: Left column matches exact Order Summary height on lg+; Delivery Address stays pinned (shrink-0) above scrollable items */}
      <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,1.38fr)_minmax(360px,0.95fr)] lg:gap-10">
        {/* LEFT COLUMN: Fixed to Order Summary height on lg+ with Address pinned at top and cart items scrolling smoothly below */}
        <div
          style={
            desktopSummaryHeight ? { height: `${desktopSummaryHeight}px` } : undefined
          }
          className="flex min-w-0 flex-col gap-5 lg:min-h-0"
        >
          {/* Delivery Location Dropdown Card — ALWAYS visible at top (shrink-0, outside the scrolling list) */}
          <CartDeliveryAddressCard
            addresses={snapshot.addresses}
            selectedAddressId={snapshot.selectedAddressId}
            busy={addressBusy}
            open={addressDrawerOpen}
            onOpenChange={setAddressDrawerOpen}
            showNewForm={showNewAddressForm}
            onShowNewFormChange={setShowNewAddressForm}
            onSelectAddress={handleSelectAddress}
            onCreateAddress={handleCreateAddress}
          />

          {/* Independently Scrollable Items & Promo Area with hidden scrollbars & stretchy elastic end-of-scroll bounce */}
          <CartElasticScrollArea
            className="min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
            contentClassName="flex min-w-0 flex-col gap-6 pb-2"
          >
            {/* Stock / Availability Banner */}
            {snapshot.stockIssues.length > 0 && (
              <div
                role="alert"
                className="flex shrink-0 items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-5 py-4 text-xs text-amber-200"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
                <div className="space-y-1.5">
                  <p className="font-semibold">Action needed before checkout</p>
                  {snapshot.stockIssues.map((issue) => (
                    <p key={issue.inventoryId} className="text-amber-200/90">
                      {issue.message}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {/* Seller-Grouped Cart Item Cards */}
            <div className="flex shrink-0 flex-col gap-6">
              {snapshot.sellerGroups.map((group) => (
                <section
                  key={group.sellerId}
                  aria-labelledby={`seller-group-${group.sellerId}`}
                  className="flex shrink-0 flex-col gap-4 rounded-3xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6"
                >
                  {/* Clickable Seller Avatar & Name Header -> /store/[seller-slug] */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                    <Link
                      href={`/store/${group.storeSlug}`}
                      className="group/seller flex min-w-0 items-center gap-3.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--color-brand)"
                    >
                      {group.logo ? (
                        <div className="relative size-10 shrink-0 overflow-hidden rounded-full border border-white/15 bg-black/50 transition-colors group-hover/seller:border-(--color-brand-hover)">
                          <Image
                            src={group.logo}
                            alt={group.storeName}
                            fill
                            unoptimized
                            sizes="40px"
                            className="object-cover"
                          />
                        </div>
                      ) : (
                        <div className="grid size-10 shrink-0 place-items-center rounded-full border border-(--color-brand)/35 bg-(--color-brand)/15 text-xs font-bold uppercase text-(--color-brand-hover) transition-colors group-hover/seller:border-(--color-brand-hover) group-hover/seller:bg-(--color-brand)/25">
                          {group.storeName.slice(0, 1)}
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
                          Seller
                        </p>
                        <h2
                          id={`seller-group-${group.sellerId}`}
                          className="truncate text-sm font-bold uppercase tracking-[0.06em] text-(--color-text-primary) transition-colors group-hover/seller:text-(--color-brand-hover)"
                        >
                          {group.storeName}
                        </h2>
                      </div>
                    </Link>

                    <div className="flex items-center gap-3 text-right">
                      <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-(--color-text-secondary)">
                        {group.pairCount} {group.pairCount === 1 ? "pair" : "pairs"}
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-(--color-text-primary)">
                        {formatZarPrice(group.merchandiseSubtotalCents / 100)}
                      </span>
                    </div>
                  </div>

                  {/* Stacked Item Cards */}
                  <div className="flex flex-col gap-4">
                    {group.items.map((item) => (
                      <CartItemCard
                        key={item.inventoryId}
                        item={item}
                        busy={pendingInventoryIds.has(item.inventoryId)}
                        onChangeQuantity={handleChangeQuantity}
                        onRemove={handleRemoveItem}
                        onWishlistToggle={handleWishlistSynced}
                      />
                    ))}
                  </div>

                  {group.appliedCoupon && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Tag className="size-3.5" aria-hidden="true" />
                        <span>
                          Coupon <strong>{group.appliedCoupon.code}</strong> applied to{" "}
                          {group.storeName}
                        </span>
                      </span>
                      <span className="font-semibold tabular-nums">
                        -{formatZarPrice(group.couponDiscountCents / 100)}
                      </span>
                    </div>
                  )}
                </section>
              ))}
            </div>

            <p className="shrink-0 text-[11px] text-(--color-text-muted) sm:hidden">
              Tip: Swipe any sneaker card left to quickly remove it from your cart.
            </p>

            {/* Promo Code Card (Zod validated) */}
            <div className="shrink-0">
              <CartPromoCodeCard
                appliedCoupons={snapshot.appliedCoupons}
                loading={couponLoading}
                feedback={couponFeedback}
                onClearFeedback={() => setCouponFeedback(null)}
                onApplyCoupon={handleApplyCoupon}
                onRemoveCoupon={handleRemoveCoupon}
              />
            </div>
          </CartElasticScrollArea>
        </div>

        {/* RIGHT COLUMN: Visible ONLY on Desktop (lg+); Mobile & Tablet use dedicated /cart/summary route */}
        <aside aria-label="Order summary" className="hidden min-w-0 lg:block">
          <CartOrderSummaryCard
            cardRef={summaryCardRef}
            snapshot={snapshot}
            checkoutBusy={checkoutBusy}
            checkoutError={checkoutError}
            onProceedToCheckout={handleProceedToCheckout}
          />
        </aside>
      </div>

      {/* Recommended Sneakers (Strictly on /cart, visible right below the cart + summary row on desktop) */}
      {recommendations.length > 0 && (
        <RecommendedRotationSection recommendations={recommendations} />
      )}

      {/* Mobile & Medium Sticky Bottom Bar -> Links to dedicated /cart/summary route */}
      <div className="fixed inset-x-3 bottom-[4.75rem] z-40 lg:hidden">
        <Link
          href={summaryHref}
          className="mx-auto flex h-14 max-w-xl items-center justify-between gap-3 rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white shadow-[0_18px_44px_-12px_rgba(124,58,237,0.88)] transition hover:bg-(--color-brand-hover)"
        >
          <span className="truncate">
            View Order Summary · {formatZarPrice(snapshot.pricing.estimatedTotalCents / 100)}
          </span>
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

// Renders compact, scaled-down real catalog sneaker recommendations strictly on /cart.
function RecommendedRotationSection({ recommendations = [] }) {
  return (
    <section aria-labelledby="complete-your-rotation-heading" className="space-y-4 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-3 border-t border-white/[0.08] pt-6">
        <div>
          <h2
            id="complete-your-rotation-heading"
            className="text-[11px] font-bold uppercase tracking-[0.18em] text-(--color-text-primary)"
          >
            COMPLETE YOUR ROTATION
          </h2>
          <p className="mt-1 text-[11px] text-(--color-text-muted)">You might also like these.</p>
        </div>
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-(--color-brand-hover) transition hover:underline"
        >
          <span>View all sneakers</span>
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 lg:gap-4">
        {recommendations.map((product) => (
          <CartRecommendedCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
