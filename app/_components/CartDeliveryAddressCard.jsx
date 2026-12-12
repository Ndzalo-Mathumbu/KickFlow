"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown, Loader2, MapPin, Plus } from "lucide-react";
import { useState } from "react";
import { cartAddressSchema, extractZodFieldErrors } from "@/app/_lib/cart-validation";
import { cn } from "@/app/_lib/utils";

export function formatAddressLine(address) {
  if (!address) return "";
  return [address.street, address.city, address.postalCode, address.country]
    .filter(Boolean)
    .join(", ");
}

const INITIAL_ADDRESS_STATE = {
  street: "",
  city: "",
  postalCode: "",
  country: "South Africa",
  province: "",
};

// Delivery location selector pill with split Country/Province inputs and Zod inline validation.
export default function CartDeliveryAddressCard({
  addresses = [],
  selectedAddressId = null,
  busy = false,
  open = false,
  onOpenChange,
  showNewForm = false,
  onShowNewFormChange,
  onSelectAddress,
  onCreateAddress,
}) {
  const [formValues, setFormValues] = useState(INITIAL_ADDRESS_STATE);
  const [fieldErrors, setFieldErrors] = useState({});
  const shouldReduceMotion = useReducedMotion();

  const selectedAddress =
    addresses.find((address) => address.id === selectedAddressId) ?? null;

  const updateField = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;

    const parsed = cartAddressSchema.safeParse(formValues);
    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    const result = await onCreateAddress(parsed.data);
    if (result?.ok) {
      setFormValues(INITIAL_ADDRESS_STATE);
      setFieldErrors({});
      onShowNewFormChange?.(false);
      onOpenChange?.(false);
    } else if (result?.fieldErrors) {
      setFieldErrors(result.fieldErrors);
    }
  };

  return (
    <div className="shrink-0 overflow-hidden rounded-2xl border border-white/[0.09] bg-[#131318]/92 shadow-[0_14px_34px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl">
      <button
        type="button"
        onClick={() => onOpenChange?.(!open)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-white/[0.03]"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-(--color-brand)/15 text-(--color-brand-hover)">
            <MapPin className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-(--color-text-muted)">
              Delivery Location
            </p>
            <p className="truncate text-sm font-medium text-(--color-text-primary)">
              {selectedAddress
                ? formatAddressLine(selectedAddress)
                : "Add a delivery address for checkout"}
            </p>
          </div>
        </div>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-(--color-text-muted) transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="delivery-address-dropdown"
            initial={shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0, y: -6 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0, y: -6 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.12 }
                : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
            }
            className="overflow-hidden border-t border-white/[0.08]"
          >
            <div className="no-scrollbar max-h-[340px] space-y-4 overflow-y-auto px-5 py-5 sm:px-6 sm:py-5">
          {addresses.length > 0 && (
            <div className="space-y-2.5">
              {addresses.map((address) => {
                const isSelected = address.id === selectedAddressId;
                return (
                  <button
                    key={address.id}
                    type="button"
                    disabled={busy}
                    onClick={() => onSelectAddress(address.id)}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-xs transition disabled:opacity-50",
                      isSelected
                        ? "border-(--color-brand)/60 bg-(--color-brand)/15 text-(--color-text-primary)"
                        : "border-white/[0.08] bg-white/[0.02] text-(--color-text-secondary) hover:border-white/20",
                    )}
                  >
                    <span className="truncate">{formatAddressLine(address)}</span>
                    {isSelected && (
                      <Check
                        className="size-4 shrink-0 text-(--color-brand-hover)"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {!showNewForm ? (
            <button
              type="button"
              onClick={() => onShowNewFormChange?.(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 pt-1 text-xs font-semibold text-(--color-brand-hover) transition hover:underline"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Add a new delivery address</span>
            </button>
          ) : (
            <form noValidate onSubmit={handleSubmit} className="grid gap-4 pt-1 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="cart-address-street"
                  className="block text-[11px] font-medium text-(--color-text-secondary)"
                >
                  Street Address
                </label>
                <input
                  id="cart-address-street"
                  type="text"
                  value={formValues.street}
                  onChange={(e) => updateField("street", e.target.value)}
                  placeholder="e.g. 14 Rivonia Rd, Sandton"
                  aria-invalid={Boolean(fieldErrors.street)}
                  className={cn(
                    "h-11 w-full rounded-xl border bg-black/40 px-3.5 text-xs text-(--color-text-primary) outline-none placeholder:text-(--color-text-muted) focus:border-(--color-brand-hover)",
                    fieldErrors.street ? "border-red-400/70" : "border-white/[0.1]",
                  )}
                />
                {fieldErrors.street && (
                  <p className="text-[11px] font-medium text-red-300">{fieldErrors.street}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cart-address-city"
                  className="block text-[11px] font-medium text-(--color-text-secondary)"
                >
                  City
                </label>
                <input
                  id="cart-address-city"
                  type="text"
                  value={formValues.city}
                  onChange={(e) => updateField("city", e.target.value)}
                  placeholder="e.g. Johannesburg"
                  aria-invalid={Boolean(fieldErrors.city)}
                  className={cn(
                    "h-11 w-full rounded-xl border bg-black/40 px-3.5 text-xs text-(--color-text-primary) outline-none placeholder:text-(--color-text-muted) focus:border-(--color-brand-hover)",
                    fieldErrors.city ? "border-red-400/70" : "border-white/[0.1]",
                  )}
                />
                {fieldErrors.city && (
                  <p className="text-[11px] font-medium text-red-300">{fieldErrors.city}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cart-address-postal"
                  className="block text-[11px] font-medium text-(--color-text-secondary)"
                >
                  Postal Code
                </label>
                <input
                  id="cart-address-postal"
                  type="text"
                  inputMode="numeric"
                  value={formValues.postalCode}
                  onChange={(e) => updateField("postalCode", e.target.value)}
                  placeholder="e.g. 2196"
                  aria-invalid={Boolean(fieldErrors.postalCode)}
                  className={cn(
                    "h-11 w-full rounded-xl border bg-black/40 px-3.5 text-xs text-(--color-text-primary) outline-none placeholder:text-(--color-text-muted) focus:border-(--color-brand-hover)",
                    fieldErrors.postalCode ? "border-red-400/70" : "border-white/[0.1]",
                  )}
                />
                {fieldErrors.postalCode && (
                  <p className="text-[11px] font-medium text-red-300">
                    {fieldErrors.postalCode}
                  </p>
                )}
              </div>

              {/* Split 2-column Country (left) + Province (right) row */}
              <div className="space-y-1.5">
                <label
                  htmlFor="cart-address-country"
                  className="block text-[11px] font-medium text-(--color-text-secondary)"
                >
                  Country
                </label>
                <input
                  id="cart-address-country"
                  type="text"
                  value={formValues.country}
                  onChange={(e) => updateField("country", e.target.value)}
                  placeholder="e.g. South Africa"
                  aria-invalid={Boolean(fieldErrors.country)}
                  className={cn(
                    "h-11 w-full rounded-xl border bg-black/40 px-3.5 text-xs text-(--color-text-primary) outline-none placeholder:text-(--color-text-muted) focus:border-(--color-brand-hover)",
                    fieldErrors.country ? "border-red-400/70" : "border-white/[0.1]",
                  )}
                />
                {fieldErrors.country && (
                  <p className="text-[11px] font-medium text-red-300">{fieldErrors.country}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cart-address-province"
                  className="block text-[11px] font-medium text-(--color-text-secondary)"
                >
                  Province
                </label>
                <input
                  id="cart-address-province"
                  type="text"
                  value={formValues.province}
                  onChange={(e) => updateField("province", e.target.value)}
                  placeholder="e.g. Gauteng"
                  aria-invalid={Boolean(fieldErrors.province)}
                  className={cn(
                    "h-11 w-full rounded-xl border bg-black/40 px-3.5 text-xs text-(--color-text-primary) outline-none placeholder:text-(--color-text-muted) focus:border-(--color-brand-hover)",
                    fieldErrors.province ? "border-red-400/70" : "border-white/[0.1]",
                  )}
                />
                {fieldErrors.province && (
                  <p className="text-[11px] font-medium text-red-300">{fieldErrors.province}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1 sm:col-span-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-(--color-brand) px-5 text-xs font-semibold text-white transition hover:bg-(--color-brand-hover) disabled:opacity-50"
                >
                  {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
                  <span>Save Address</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFieldErrors({});
                    onShowNewFormChange?.(false);
                  }}
                  className="h-10 cursor-pointer rounded-full px-4 text-xs text-(--color-text-muted) transition hover:text-(--color-text-primary)"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
