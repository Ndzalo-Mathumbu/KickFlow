"use client";

import Link from "next/link";
import { CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { formatZarPrice } from "@/app/_lib/sneaker-card-utils";
import { cn } from "@/app/_lib/utils";
import CartElasticScrollArea from "./CartElasticScrollArea";

// Spacious yet desktop-height-balanced Order Summary + Seller Payment Breakdown card.
export default function CartOrderSummaryCard({
  snapshot,
  checkoutBusy = false,
  checkoutError = null,
  onProceedToCheckout,
  cardRef = null,
}) {
  if (!snapshot) return null;

  return (
    <div
      ref={cardRef}
      className="flex flex-col gap-5 rounded-3xl border border-white/[0.09] bg-[#131318]/94 p-6 shadow-[0_24px_60px_-32px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:p-7"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-(--color-text-primary)">
          Order Summary
        </h2>
        <p className="text-xs text-(--color-text-muted)">
          {snapshot.totalPairCount} {snapshot.totalPairCount === 1 ? "pair" : "pairs"} ·{" "}
          {snapshot.uniqueSellerCount}{" "}
          {snapshot.uniqueSellerCount === 1 ? "seller" : "sellers"}
        </p>
      </div>

      {/* Pricing Breakdown with crisp spacing */}
      <dl className="space-y-3 border-y border-white/[0.08] py-4 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-(--color-text-secondary)">Subtotal</dt>
          <dd className="font-semibold tabular-nums text-(--color-text-primary)">
            {formatZarPrice(snapshot.pricing.merchandiseSubtotalCents / 100)}
          </dd>
        </div>

        {snapshot.pricing.listingSavingsCents > 0 && (
          <div className="flex items-center justify-between gap-4 text-xs">
            <dt className="text-(--color-text-muted)">Active sale savings (included)</dt>
            <dd className="font-medium tabular-nums text-emerald-300">
              -{formatZarPrice(snapshot.pricing.listingSavingsCents / 100)}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <dt className="text-(--color-text-secondary)">Promo discounts</dt>
          <dd
            className={cn(
              "font-semibold tabular-nums",
              snapshot.pricing.couponDiscountCents > 0
                ? "text-emerald-300"
                : "text-(--color-text-muted)",
            )}
          >
            {snapshot.pricing.couponDiscountCents > 0
              ? `-${formatZarPrice(snapshot.pricing.couponDiscountCents / 100)}`
              : "R 0"}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4">
          <dt className="text-(--color-text-secondary)">
            Shipping
            {snapshot.uniqueSellerCount > 1 && (
              <span className="ml-1.5 text-[11px] text-(--color-text-muted)">(per seller)</span>
            )}
          </dt>
          <dd className="shrink-0 text-xs font-medium text-(--color-text-muted)">
            {snapshot.pricing.shippingLabel}
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-4 border-t border-white/[0.08] pt-3.5">
          <dt className="text-sm font-bold text-(--color-text-primary)">Estimated total</dt>
          <dd className="text-xl font-bold tabular-nums text-(--color-text-primary)">
            {formatZarPrice(snapshot.pricing.estimatedTotalCents / 100)}
          </dd>
        </div>
      </dl>

      {/* Seller-by-Seller Payment Breakdown Table with generous horizontal & vertical cell padding */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-(--color-text-primary)">
            Seller Payment Breakdown
          </h3>
          <span className="text-[10px] font-medium uppercase tracking-wider text-(--color-text-muted)">
            Estimate
          </span>
        </div>

        <CartElasticScrollArea className="max-h-[190px] overflow-auto rounded-2xl border border-white/[0.08] bg-black/35">
          <table className="w-full min-w-[290px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] text-[10px] uppercase tracking-wider text-(--color-text-muted)">
                <th className="px-4 py-3 font-semibold">Seller</th>
                <th className="px-3 py-3 text-right font-semibold">Items</th>
                <th className="px-3 py-3 text-right font-semibold">You Pay</th>
                <th className="px-4 py-3 text-right font-semibold">Est. Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {snapshot.sellerBreakdown.map((row) => (
                <tr key={row.sellerId} className="align-top">
                  <td className="px-4 py-3">
                    <Link
                      href={`/store/${row.storeSlug}`}
                      className="font-medium text-(--color-text-primary) transition-colors hover:text-(--color-brand-hover) hover:underline"
                    >
                      {row.storeName}
                    </Link>
                    <p className="mt-1 text-[10px] leading-4 text-(--color-text-muted)">
                      {row.commissionRate}% fee ({formatZarPrice(row.commissionCents / 100)})
                      {row.couponCode ? ` · ${row.couponCode}` : ""}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-(--color-text-secondary)">
                    {row.itemCount}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums text-(--color-text-primary)">
                    {formatZarPrice(row.buyerPayableCents / 100)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-violet-200">
                    {formatZarPrice(row.estimatedSellerNetCents / 100)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-white/[0.1] bg-white/[0.03] font-semibold">
                <td className="px-4 py-3 text-(--color-text-primary)">Subtotal</td>
                <td className="px-3 py-3 text-right tabular-nums text-(--color-text-primary)">
                  {snapshot.totalPairCount}
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-(--color-text-primary)">
                  {formatZarPrice(snapshot.pricing.estimatedTotalCents / 100)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-violet-200">
                  {formatZarPrice(snapshot.pricing.totalEstimatedSellerNetCents / 100)}
                </td>
              </tr>
            </tfoot>
          </table>
        </CartElasticScrollArea>

        <p className="text-[11px] leading-5 text-(--color-text-muted)">
          <strong className="font-medium text-(--color-text-secondary)">You Pay</strong> is
          merchandise before shipping;{" "}
          <strong className="font-medium text-(--color-text-secondary)">Est. Net</strong> is each
          seller&apos;s estimated payout after commission. Final totals confirm at checkout.
        </p>
      </div>

      {/* Checkout Action & Trust Note */}
      <div className="space-y-3 pt-0.5">
        {checkoutError && (
          <p role="alert" className="text-xs font-medium text-red-300">
            {checkoutError}
          </p>
        )}

        <button
          type="button"
          disabled={checkoutBusy || !snapshot.canCheckout}
          onClick={onProceedToCheckout}
          className="flex h-13 w-full cursor-pointer items-center justify-between gap-3 rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white shadow-[0_14px_34px_-12px_rgba(124,58,237,0.85)] transition hover:bg-(--color-brand-hover) disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="inline-flex items-center gap-2">
            {checkoutBusy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            <span>{checkoutBusy ? "Validating cart..." : "Proceed to Checkout"}</span>
          </span>
          <span className="font-bold tabular-nums">
            {formatZarPrice(snapshot.pricing.estimatedTotalCents / 100)}
          </span>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-(--color-text-muted)">
          <span className="inline-flex items-center gap-1.5">
            <CreditCard className="size-3.5 text-(--color-brand-hover)" aria-hidden="true" />
            <span>Stripe Card Checkout</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-(--color-brand-hover)" aria-hidden="true" />
            <span>Stock &amp; prices verified</span>
          </span>
        </div>
      </div>
    </div>
  );
}
