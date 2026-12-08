const CONFIGURED_IMAGE_HOSTS = new Set([
  "d1kwz9lny18c3r.cloudfront.net",
  "thefoschini.vtexassets.com",
  "timberland.co.za",
]);

const SNEAKER_ACCENT_COLORS = [
  { color: "#ef4444", words: ["red", "crimson", "burgundy", "wine", "maroon"] },
  { color: "#f97316", words: ["orange", "clay", "rust", "copper"] },
  { color: "#eab308", words: ["yellow", "gold", "mustard"] },
  { color: "#22c55e", words: ["green", "olive", "khaki"] },
  { color: "#3b82f6", words: ["blue", "navy", "teal"] },
  { color: "#a855f7", words: ["purple", "violet", "lilac"] },
  { color: "#ec4899", words: ["pink", "rose", "fuchsia"] },
  { color: "#a16207", words: ["brown", "tan", "beige", "taupe"] },
  { color: "#d4a017", words: ["cream", "ivory"] },
  { color: "#94a3b8", words: ["white", "black", "grey", "gray", "silver"] },
];

/** Resolve a product colour name to a safe accent for its image pagination. */
export function getSneakerAccentColor(color) {
  const colorWords = String(color ?? "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);

  return (
    SNEAKER_ACCENT_COLORS.find(({ words }) =>
      words.some((word) => colorWords.includes(word)),
    )?.color ?? "var(--color-brand)"
  );
}

export const SALE_BADGE_VARIANTS = {
  "BIGGEST SALE": {
    tier: 1,
    icon: "flame",
    containerClass:
      "bg-[#881337]/80 text-rose-50 border-0 shadow-[0_4px_14px_rgba(136,19,55,0.35)]",
    dotClass: "bg-rose-300",
  },
  "FLASH SALE": {
    tier: 1,
    icon: "zap",
    containerClass:
      "bg-[#78350f]/80 text-amber-50 border-0 shadow-[0_4px_14px_rgba(120,53,15,0.35)]",
    dotClass: "bg-amber-300",
  },
  "LIMITED OFFER": {
    tier: 2,
    icon: "sparkles",
    containerClass:
      "bg-[#5b21b6]/80 text-violet-50 border-0 shadow-[0_4px_14px_rgba(91,33,182,0.32)]",
    dotClass: "bg-violet-300",
  },
  "EXCLUSIVE DEAL": {
    tier: 2,
    icon: "crown",
    containerClass:
      "bg-neutral-950/90 text-neutral-100 border-0 shadow-[0_4px_14px_rgba(0,0,0,0.4)]",
    dotClass: "bg-neutral-200",
  },
  "HOT DEAL": {
    tier: 2,
    icon: "flame",
    containerClass:
      "bg-[#9a3412]/80 text-orange-50 border-0 shadow-[0_4px_14px_rgba(154,52,18,0.32)]",
    dotClass: "bg-orange-300",
  },
  "PRICE DROP": {
    tier: 2,
    icon: "trending-down",
    containerClass:
      "bg-[#065f46]/80 text-emerald-50 border-0",
    dotClass: "bg-emerald-300",
  },
  CLEARANCE: {
    tier: 3,
    icon: "tag",
    containerClass:
      "bg-neutral-800/80 text-neutral-100 border-0  shadow-[0_4px_12px_rgba(0,0,0,0.28)]",
    dotClass: "bg-neutral-300",
  },
};

const DEFAULT_BADGE_VARIANT = {
  tier: 2,
  icon: "tag",
  containerClass:
    "bg-[#5b21b6]/80 text-violet-50 border-0 shadow-[0_4px_14px_rgba(91,33,182,0.28)]",
  dotClass: "bg-violet-300",
};

/**
 * Formats a numeric price in South African Rand (R), matching KickFlow's ZAR currency.
 */
export function formatZarPrice(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return "R 0";

  const hasCents = Math.abs(numeric % 1) > 0.001;
  const formatted = numeric.toLocaleString("en-US", {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  });

  return `R ${formatted}`;
}

/**
 * Resolves an expiry timestamp in milliseconds from supported product date fields.
 * Returns null if the product does not carry a time-limited promotion timestamp.
 */
export function getSaleExpiryTimestamp(product) {
  const rawExpiry =
    product?.saleEndsAt ??
    product?.saleExpiresAt ??
    product?.promotionEndsAt ??
    product?.discountEndsAt ??
    product?.saleEndDate ??
    product?.expiresAt ??
    null;

  if (rawExpiry === null || rawExpiry === undefined || rawExpiry === "") {
    return null;
  }

  if (typeof rawExpiry === "number") {
    if (!Number.isFinite(rawExpiry) || rawExpiry <= 0) return null;
    return rawExpiry < 1e12 ? rawExpiry * 1000 : rawExpiry;
  }

  const parsed = new Date(rawExpiry).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Computes countdown parts for a target timestamp.
 *
 * Returns days, hours, minutes, seconds individually so the UI can format
 * them as needed (e.g. "05d:14hr:34m" for a compact sale timer).
 *
 * Days are included so multi-day sales never truncate to "00:xx:xx" and
 * confuse shoppers — the timer accurately reflects how long is left.
 */
export function getRemainingTimeParts(expiresAtMs, nowMs = Date.now()) {
  if (!expiresAtMs || !Number.isFinite(expiresAtMs)) {
    return {
      hasCountdown: false,
      isExpired: true,
      totalMs: 0,
      days: "00",
      hours: "00",
      minutes: "00",
      seconds: "00",
    };
  }

  const diff = Math.max(0, expiresAtMs - nowMs);
  if (diff <= 0) {
    return {
      hasCountdown: true,
      isExpired: true,
      totalMs: 0,
      days: "00",
      hours: "00",
      minutes: "00",
      seconds: "00",
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  // Break down into days, hours within that day, minutes within that hour, seconds
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    hasCountdown: true,
    isExpired: false,
    totalMs: diff,
    days: String(days).padStart(2, "0"),
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
  };
}

/**
 * Computes original price, discounted price, discount percentage, and active sale state.
 * Respects timed promotion expiration when an expiry timestamp is present.
 */
export function getSneakerPricing(product, isPromoExpired = false) {
  const basePrice = Number(product?.price ?? 0);
  const safeBasePrice = Number.isFinite(basePrice) && basePrice >= 0 ? basePrice : 0;

  const rawOriginal =
    product?.originalPrice != null ? Number(product.originalPrice) : null;
  const rawSalePrice =
    product?.salePrice != null ? Number(product.salePrice) : null;

  const hasExplicitPair =
    Number.isFinite(rawOriginal) &&
    rawOriginal > 0 &&
    Number.isFinite(rawSalePrice) &&
    rawSalePrice >= 0 &&
    rawSalePrice < rawOriginal;

  const rawDiscount = Number(product?.discount ?? 0);
  const safeDiscount = Number.isFinite(rawDiscount)
    ? Math.min(99, Math.max(0, Math.round(rawDiscount)))
    : 0;

  const hasExpiry = getSaleExpiryTimestamp(product) !== null;
  const promoStopped = hasExpiry && isPromoExpired;
  const saleEnabled = product?.sale !== false && !promoStopped;

  if (hasExplicitPair && saleEnabled) {
    const derivedDiscount = Math.round(
      ((rawOriginal - rawSalePrice) / rawOriginal) * 100,
    );
    return {
      originalPrice: rawOriginal,
      discountedPrice: rawSalePrice,
      discountPercent: derivedDiscount,
      isOnSale: derivedDiscount > 0,
    };
  }

  if (hasExplicitPair && !saleEnabled) {
    return {
      originalPrice: rawOriginal,
      discountedPrice: rawOriginal,
      discountPercent: 0,
      isOnSale: false,
    };
  }

  const isOnSale =
    saleEnabled && (Boolean(product?.sale) || safeDiscount > 0) && safeDiscount > 0;

  const discountedPrice = isOnSale
    ? Math.max(0, Math.round(safeBasePrice * (1 - safeDiscount / 100)))
    : safeBasePrice;

  return {
    originalPrice: safeBasePrice,
    discountedPrice,
    discountPercent: isOnSale ? safeDiscount : 0,
    isOnSale,
  };
}

/**
 * Resolves a single promotional badge configuration from product metadata.
 * Returns null if the product is not on an active promotion.
 */
export function getSaleBadgeConfig(product, { isPromoExpired = false } = {}) {
  if (!product) return null;

  const hasExpiry = getSaleExpiryTimestamp(product) !== null;
  if (hasExpiry && isPromoExpired) return null;
  if (product.sale === false) return null;

  const rawLabel =
    product.saleType ??
    product.promotionType ??
    product.promoLabel ??
    product.saleLabel ??
    product.badgeLabel ??
    product.promotionCategory ??
    null;

  const discount = Number(product.discount ?? 0);
  const isSaleActive =
    Boolean(product.sale) ||
    (Number.isFinite(discount) && discount > 0) ||
    Boolean(rawLabel && String(rawLabel).trim().length > 0);

  if (!isSaleActive) return null;

  let resolvedLabel = rawLabel
    ? String(rawLabel).trim().toUpperCase().replace(/[_-]+/g, " ")
    : "";

  if (!resolvedLabel) {
    if (discount >= 40) {
      resolvedLabel = "BIGGEST SALE";
    } else if (discount >= 25) {
      resolvedLabel = "HOT DEAL";
    } else if (
      typeof product.numRemaining === "number" &&
      product.numRemaining > 0 &&
      product.numRemaining <= 5
    ) {
      resolvedLabel = "LIMITED OFFER";
    } else if (discount > 0) {
      resolvedLabel = "PRICE DROP";
    } else {
      resolvedLabel = "LIMITED OFFER";
    }
  }

  const style = SALE_BADGE_VARIANTS[resolvedLabel] ?? DEFAULT_BADGE_VARIANT;

  return {
    label: resolvedLabel,
    ...style,
  };
}

/**
 * Picks the primary displayable sneaker image URL.
 */
export function getPrimarySneakerImage(product) {
  if (!product) return null;

  if (Array.isArray(product.image)) {
    const valid = product.image.find(
      (item) => typeof item === "string" && item.trim().length > 0,
    );
    return valid ? valid.trim() : null;
  }

  if (typeof product.image === "string" && product.image.trim().length > 0) {
    return product.image.trim();
  }

  return null;
}

/**
 * Checks whether next/image can optimize this URL under next.config.mjs remotePatterns.
 */
export function shouldUnoptimizeImage(src) {
  if (!src || typeof src !== "string") return true;
  if (src.startsWith("/") || src.startsWith("data:") || src.startsWith("blob:")) {
    return false;
  }

  try {
    const parsed = new URL(src);
    return !CONFIGURED_IMAGE_HOSTS.has(parsed.hostname);
  } catch {
    return true;
  }
}

/**
 * Determines whether the sneaker is out of stock based on KickFlow product fields.
 */
export function isSneakerOutOfStock(product) {
  if (!product) return true;
  if (typeof product.numRemaining === "number" && product.numRemaining <= 0) {
    return true;
  }
  const stockLabel = String(product.stock ?? "").trim().toLowerCase();
  return stockLabel.includes("out");
}
