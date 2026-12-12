"use client";

import { Loader2, Tag, X } from "lucide-react";
import { useState } from "react";
import { extractZodFieldErrors, promoCodeSchema } from "@/app/_lib/cart-validation";
import { formatZarPrice } from "@/app/_lib/sneaker-card-utils";
import { cn } from "@/app/_lib/utils";

// Promo code input card with Zod validation and seller-specific applied coupon chips.
export default function CartPromoCodeCard({
  appliedCoupons = [],
  loading = false,
  feedback = null,
  onClearFeedback,
  onApplyCoupon,
  onRemoveCoupon,
}) {
  const [couponInput, setCouponInput] = useState("");
  const [validationError, setValidationError] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    const parsed = promoCodeSchema.safeParse({ code: couponInput });
    if (!parsed.success) {
      const errors = extractZodFieldErrors(parsed.error);
      setValidationError(errors.code || "Enter a valid promotional code.");
      return;
    }

    setValidationError(null);
    const result = await onApplyCoupon(parsed.data.code);
    if (result?.ok) {
      setCouponInput("");
    }
  };

  return (
    <section
      aria-labelledby="promo-code-heading"
      className="rounded-3xl border border-white/[0.08] bg-[#131318]/90 p-5 backdrop-blur-xl sm:p-6"
    >
      <div className="flex items-center gap-2.5">
        <Tag className="size-4 text-(--color-brand-hover)" aria-hidden="true" />
        <h2
          id="promo-code-heading"
          className="text-sm font-bold tracking-tight text-(--color-text-primary)"
        >
          Have a promo code?
        </h2>
      </div>
      <p className="mt-1.5 text-xs leading-5 text-(--color-text-muted)">
        Seller promo codes apply automatically to eligible listings from that seller.
      </p>

      <form noValidate onSubmit={handleSubmit} className="mt-4 flex items-center gap-2.5">
        <input
          type="text"
          value={couponInput}
          onChange={(e) => {
            setCouponInput(e.target.value.toUpperCase());
            if (validationError) setValidationError(null);
            if (feedback) onClearFeedback?.();
          }}
          placeholder="Enter promo code (e.g. SOLEDISTRICT10)"
          aria-label="Promotional code"
          aria-invalid={Boolean(validationError)}
          className={cn(
            "h-11 min-w-0 flex-1 rounded-full border bg-black/45 px-4 text-xs font-medium uppercase tracking-wider text-(--color-text-primary) outline-none placeholder:normal-case placeholder:tracking-normal placeholder:text-(--color-text-muted) focus:border-(--color-brand-hover)",
            validationError ? "border-red-400/70" : "border-white/[0.1]",
          )}
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-(--color-brand) px-6 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:bg-(--color-brand-hover) disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            "Apply"
          )}
        </button>
      </form>

      {validationError && (
        <p role="alert" className="mt-2.5 text-xs font-medium text-red-300">
          {validationError}
        </p>
      )}

      {!validationError && feedback && (
        <p
          role="status"
          className={cn(
            "mt-2.5 text-xs font-medium",
            feedback.type === "success" ? "text-emerald-300" : "text-red-300",
          )}
        >
          {feedback.text}
        </p>
      )}

      {appliedCoupons.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          {appliedCoupons.map((coupon) => (
            <span
              key={coupon.id}
              className="inline-flex items-center gap-2 rounded-full border border-(--color-brand)/40 bg-(--color-brand)/15 py-1.5 pl-3.5 pr-2 text-xs text-violet-100"
            >
              <span className="font-semibold tracking-wide">{coupon.code}</span>
              <span className="text-[11px] text-violet-200/80">
                {coupon.sellerStoreName} · -{formatZarPrice(coupon.discountCents / 100)}
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => onRemoveCoupon(coupon.code)}
                aria-label={`Remove promo code ${coupon.code}`}
                className="grid size-5 cursor-pointer place-items-center rounded-full bg-white/10 text-violet-100 transition hover:bg-white/20"
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
