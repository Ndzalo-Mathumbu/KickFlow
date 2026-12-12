"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, ShoppingBag } from "lucide-react";
import { useMemo, useState } from "react";
import {
  applyCartCoupon,
  createCartAddress,
  removeCartCoupon,
  selectCartAddress,
  startCartCheckout,
} from "@/app/_lib/actions";
import { formatZarPrice } from "@/app/_lib/sneaker-card-utils";
import CartDeliveryAddressCard from "./CartDeliveryAddressCard";
import CartOrderSummaryCard from "./CartOrderSummaryCard";
import CartPromoCodeCard from "./CartPromoCodeCard";
import { ErrorAlert, SuccessAlert } from "./Notifications";

// Dedicated Order Summary view for mobile & tablet (/cart/summary) — intentionally omits recommended sneakers.
export default function CartSummaryClient({ initialSnapshot, isAuthenticated = false }) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState(null);
  const [addressDrawerOpen, setAddressDrawerOpen] = useState(false);
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);
  const [addressBusy, setAddressBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState(null);

  const appliedCodes = useMemo(
    () => (snapshot?.appliedCoupons ?? []).map((coupon) => coupon.code),
    [snapshot],
  );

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
      if (result.snapshot) setSnapshot(result.snapshot);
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

  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex w-full max-w-2xl min-w-0 flex-col gap-6 pb-28 pt-8 sm:px-2 sm:pt-10 lg:pb-16 lg:pt-12">
        <Link
          href="/cart"
          className="inline-flex w-fit items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-(--color-text-secondary) transition hover:text-(--color-brand-hover)"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Cart</span>
        </Link>
        <div className="rounded-3xl border border-white/[0.08] bg-[#131318]/90 px-6 py-12 text-center">
          <h1 className="text-xl font-bold text-(--color-text-primary)">
            Sign in to view your order summary
          </h1>
          <Link
            href="/sign-in?callbackUrl=/cart/summary"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-(--color-brand) px-7 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-(--color-brand-hover)"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (!snapshot || snapshot.distinctItemCount === 0) {
    return (
      <div className="mx-auto flex w-full max-w-2xl min-w-0 flex-col gap-6 pb-28 pt-8 sm:px-2 sm:pt-10 lg:pb-16 lg:pt-12">
        <Link
          href="/cart"
          className="inline-flex w-fit items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-(--color-text-secondary) transition hover:text-(--color-brand-hover)"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Cart</span>
        </Link>
        <div className="rounded-3xl border border-white/[0.08] bg-[#131318]/90 px-6 py-12 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-(--color-brand)/35 bg-(--color-brand)/15 text-(--color-brand-hover)">
            <ShoppingBag className="size-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-(--color-text-primary)">
            Your cart is looking a little empty.
          </h1>
          <p className="mt-2 text-sm text-(--color-text-muted)">
            Add sneakers to your cart to review your order summary and seller breakdown.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-(--color-brand) px-7 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-(--color-brand-hover)"
          >
            Explore Sneakers
          </Link>
        </div>
      </div>
    );
  }

  const heading = snapshot.userFirstName
    ? `${snapshot.userFirstName}'s Order Summary`
    : "Order Summary";

  return (
    <div className="mx-auto flex w-full max-w-2xl min-w-0 flex-col gap-6 pb-28 pt-8 sm:px-2 sm:pt-10 lg:pb-16 lg:pt-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/cart"
          className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#131318]/85 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-(--color-text-primary) transition hover:border-(--color-brand-hover) hover:text-(--color-brand-hover)"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to Cart</span>
        </Link>

        <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#131318]/90 px-4 py-2 text-xs font-semibold tabular-nums text-(--color-text-primary)">
          <span
            aria-hidden="true"
            className="inline-block size-2 rounded-full bg-(--color-brand-hover)"
          />
          <span>
            {snapshot.distinctItemCount}{" "}
            {snapshot.distinctItemCount === 1 ? "item in cart" : "items in cart"}
          </span>
        </span>
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-(--color-text-primary) sm:text-3xl">
        {heading}
      </h1>

      {snapshot.stockIssues.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-5 py-4 text-xs text-amber-200"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
          <div className="space-y-1.5">
            <p className="font-semibold">Action needed in your cart before checkout</p>
            {snapshot.stockIssues.map((issue) => (
              <p key={issue.inventoryId} className="text-amber-200/90">
                {issue.message}
              </p>
            ))}
          </div>
        </div>
      )}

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

      <CartPromoCodeCard
        appliedCoupons={snapshot.appliedCoupons}
        loading={couponLoading}
        feedback={couponFeedback}
        onClearFeedback={() => setCouponFeedback(null)}
        onApplyCoupon={handleApplyCoupon}
        onRemoveCoupon={handleRemoveCoupon}
      />

      <CartOrderSummaryCard
        snapshot={snapshot}
        checkoutBusy={checkoutBusy}
        checkoutError={checkoutError}
        onProceedToCheckout={handleProceedToCheckout}
      />
    </div>
  );
}
