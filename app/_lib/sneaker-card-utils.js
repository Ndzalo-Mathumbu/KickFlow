const CONFIGURED_IMAGE_HOSTS = new Set([
  "d1kwz9lny18c3r.cloudfront.net",
  "thefoschini.vtexassets.com",
  "timberland.co.za",
]);

const SNEAKER_ACCENT_COLORS = [
  { color: "#dc2626", words: ["red", "crimson", "burgundy", "wine", "maroon", "garnet", "scarlet", "enamel", "chicago", "bred"] },
  { color: "#ea580c", words: ["orange", "clay", "rust", "copper", "coral", "syracuse", "blaze"] },
  { color: "#eab308", words: ["yellow", "gold", "mustard", "maize", "taxi", "ochre"] },
  { color: "#16a34a", words: ["green", "olive", "khaki", "pine", "forest", "emerald", "mint", "sage", "collegiate"] },
  { color: "#2563eb", words: ["blue", "navy", "teal", "cobalt", "indigo", "royal", "unc", "polar", "halo", "obsidian", "slate"] },
  { color: "#7c3aed", words: ["purple", "violet", "lilac", "lavender", "plum"] },
  { color: "#ec4899", words: ["pink", "rose", "fuchsia", "blush", "magenta"] },
  { color: "#92400e", words: ["brown", "tan", "palomino", "cacao", "mocha", "espresso", "chocolate", "chestnut", "wheat", "gum", "nubuck"] },
  { color: "#e5dec9", words: ["cream", "ivory", "sail", "parchment", "egret", "oatmeal", "beige", "sand", "sanddrift", "bone", "chalk", "ecru", "taupe"] },
  { color: "#f8fafc", words: ["white", "optical", "cloud", "summit"] },
  { color: "#a1a1aa", words: ["grey", "gray", "silver", "fog", "granite", "pewter", "putty", "drizzle", "ash", "smoke", "stone", "shadow", "metallic"] },
  { color: "#27272a", words: ["black", "charcoal", "onyx", "carbon", "core", "panda"] },
];

const NEUTRAL_LIGHT_WORDS = new Set([
  "white", "optical", "cloud", "summit", "sail", "chalk", "egret", "cream", "ivory", "bone",
]);

const NEUTRAL_GREY_WORDS = new Set([
  "grey", "gray", "silver", "fog", "granite", "pewter", "putty", "drizzle", "ash", "smoke", "stone", "shadow",
]);

const NEUTRAL_DARK_WORDS = new Set([
  "black", "charcoal", "onyx", "carbon", "core", "panda",
]);

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function parseHexToRgb(hex) {
  if (!HEX_COLOR_RE.test(String(hex ?? "").trim())) return null;
  const clean = hex.trim().slice(1);
  const full = clean.length === 3
    ? clean.split("").map((c) => c + c).join("")
    : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function getRelativeLuminance(rgb) {
  if (!rgb) return 0.5;
  return (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
}

function getHexSaturation(rgb) {
  if (!rgb) return 0;
  const max = Math.max(rgb.r, rgb.g, rgb.b) / 255;
  const min = Math.min(rgb.r, rgb.g, rgb.b) / 255;
  return max === 0 ? 0 : (max - min) / max;
}

/** Resolve a product colour name to a safe accent for its image pagination (defaults to neutral silver, never static purple). */
export function getSneakerAccentColor(color, colorHex) {
  const normalizedHex = typeof colorHex === "string" ? colorHex.trim() : "";
  const rgb = parseHexToRgb(normalizedHex);
  const colorWords = String(color ?? "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);

  // Use the real colorway hex when it carries a distinct chromatic hue.
  if (rgb && getHexSaturation(rgb) >= 0.22) {
    return normalizedHex;
  }

  // Prefer matching chromatic colorway words before neutrals.
  const chromaticMatch = SNEAKER_ACCENT_COLORS.slice(0, 9).find(({ words }) =>
    words.some((word) => colorWords.includes(word)),
  );
  if (chromaticMatch) return chromaticMatch.color;

  // For white/grey/black neutral sneakers, reflect their true neutral tone.
  const hasLight = colorWords.some((word) => NEUTRAL_LIGHT_WORDS.has(word));
  const hasGrey = colorWords.some((word) => NEUTRAL_GREY_WORDS.has(word));
  const hasDark = colorWords.some((word) => NEUTRAL_DARK_WORDS.has(word));

  if (hasLight && hasGrey) return "#e4e4e7";
  if (hasLight && hasDark) return "#f4f4f5";
  if (hasLight) return "#ffffff";
  if (hasGrey) return rgb ? normalizedHex : "#a1a1aa";
  if (hasDark) return "#3f3f46";

  if (rgb) return normalizedHex;
  return "#d4d4d8";
}

/**
 * Builds active & inactive pagination dot styles that dynamically reflect a
 * sneaker slide's colorway while preserving contrast over full-bleed photos.
 */
export function getSneakerDotPalette({ color, name, colorHex } = {}) {
  const combinedLabel = [color, name].filter(Boolean).join(" ");
  const colorWords = combinedLabel
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);

  const hasLight = colorWords.some((word) => NEUTRAL_LIGHT_WORDS.has(word));
  const hasGrey = colorWords.some((word) => NEUTRAL_GREY_WORDS.has(word));
  const hasDark = colorWords.some((word) => NEUTRAL_DARK_WORDS.has(word));
  const primaryHex = getSneakerAccentColor(combinedLabel, colorHex);
  const rgb = parseHexToRgb(primaryHex);
  const luminance = getRelativeLuminance(rgb);
  const saturation = getHexSaturation(rgb);

  // Neutral white / grey / black colorways: use crisp white/grey-toned dots that clearly mirror the sneaker.
  if (saturation < 0.2) {
    if (hasLight && hasGrey) {
      return {
        activeBg: "#ffffff",
        activeBorder: "#a1a1aa",
        inactiveBg: "rgba(212, 212, 216, 0.58)",
        inactiveBorder: "rgba(161, 161, 170, 0.72)",
      };
    }
    if (hasLight && hasDark) {
      return {
        activeBg: "#f8fafc",
        activeBorder: "#27272a",
        inactiveBg: "rgba(161, 161, 170, 0.58)",
        inactiveBorder: "rgba(39, 39, 42, 0.65)",
      };
    }
    if (hasLight || luminance >= 0.8) {
      return {
        activeBg: "#ffffff",
        activeBorder: "rgba(113, 113, 122, 0.75)",
        inactiveBg: "rgba(228, 228, 231, 0.55)",
        inactiveBorder: "rgba(161, 161, 170, 0.68)",
      };
    }
    if (hasGrey || luminance >= 0.35) {
      return {
        activeBg: primaryHex,
        activeBorder: "rgba(244, 244, 245, 0.85)",
        inactiveBg: `color-mix(in srgb, ${primaryHex} 52%, transparent)`,
        inactiveBorder: "rgba(228, 228, 231, 0.58)",
      };
    }
    // Deep black / charcoal neutral sneakers
    return {
      activeBg: "#27272a",
      activeBorder: "rgba(244, 244, 245, 0.88)",
      inactiveBg: "rgba(63, 63, 70, 0.62)",
      inactiveBorder: "rgba(212, 212, 216, 0.62)",
    };
  }

  // Chromatic colorways: use the slide's actual colorway hue with a contrasting rim.
  const rim = luminance < 0.32 ? "rgba(255, 255, 255, 0.75)" : `color-mix(in srgb, ${primaryHex} 88%, #000000 12%)`;
  return {
    activeBg: primaryHex,
    activeBorder: rim,
    inactiveBg: `color-mix(in srgb, ${primaryHex} 45%, rgba(255, 255, 255, 0.22))`,
    inactiveBorder: `color-mix(in srgb, ${primaryHex} 72%, rgba(255, 255, 255, 0.35))`,
  };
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
 * Builds a clean, URL-safe slug for sneaker product detail URLs.
 */
export function slugifySneakerName(name) {
  return String(name ?? "sneaker")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "sneaker";
}

/**
 * Builds a PDP link that preserves the active colorway and matching seller listing.
 */
export function buildSneakerDetailHref(item, activeSlide = null) {
  const listingId = activeSlide?.listingId ?? item?.listingId ?? item?.id;
  const slug = slugifySneakerName(item?.name);
  const colorwayId = activeSlide?.productColorwayId ?? item?.primaryColorwayId ?? null;
  const query = colorwayId ? `?colorway=${encodeURIComponent(colorwayId)}` : "";
  return `/shop/${listingId}-${slug}${query}`;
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
