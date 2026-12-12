import { z } from "zod";

/**
 * Zod schema for validating a buyer's delivery address form (split Country + Province).
 * @typedef {z.infer<typeof cartAddressSchema>} CartAddressInput
 */
export const cartAddressSchema = z.object({
  street: z
    .string()
    .trim()
    .min(3, "Enter a street address (at least 3 characters).")
    .max(160, "Street address is too long."),
  city: z
    .string()
    .trim()
    .min(2, "Enter a city or suburb.")
    .max(80, "City name is too long."),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{4,10}$/, "Enter a valid numeric postal code (4–10 digits)."),
  country: z
    .string()
    .trim()
    .min(2, "Enter a country.")
    .max(80, "Country name is too long."),
  province: z
    .string()
    .trim()
    .min(2, "Enter a province or state.")
    .max(80, "Province name is too long."),
});

/**
 * Zod schema for validating a promotional coupon code submission.
 * @typedef {z.infer<typeof promoCodeSchema>} PromoCodeInput
 */
export const promoCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Promo code must be at least 3 characters.")
    .max(32, "Promo code cannot exceed 32 characters.")
    .regex(/^[A-Za-z0-9_-]+$/, "Promo codes can only contain letters, numbers, hyphens, or underscores.")
    .transform((value) => value.toUpperCase()),
});

/**
 * Maps a Zod safeParse error into a clean field-keyed error dictionary for inline form messages.
 * @param {import("zod").ZodError} zodError
 * @returns {Record<string, string>}
 */
export function extractZodFieldErrors(zodError) {
  /** @type {Record<string, string>} */
  const fieldErrors = {};
  for (const issue of zodError?.issues ?? []) {
    const key = String(issue.path?.[0] ?? "_form");
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}
