import crypto from "node:crypto";
import {
  getAllCartitems,
  getFirstCreatedAddress,
  getOrder,
  getProducts,
  getUserAddresses,
  prisma,
} from "./data-service";
import { formatZarPrice, slugifySneakerName } from "./sneaker-card-utils";

const COUPON_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

// Normalizes a promotional code consistently by trimming whitespace and uppercasing.
export function normalizeCouponCode(rawCode) {
  return String(rawCode ?? "")
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();
}

// Generates a cryptographically unpredictable coupon code and checks database uniqueness with collision retry.
export async function generateUniqueCouponCode(prefix = "KF", segmentLength = 8, maxAttempts = 10) {
  const cleanPrefix = normalizeCouponCode(prefix).replace(/[^A-Z0-9]/g, "").slice(0, 6);
  const length = Math.max(6, Math.min(16, Number(segmentLength) || 8));

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const bytes = crypto.randomBytes(length);
    let randomPart = "";
    for (let idx = 0; idx < length; idx += 1) {
      randomPart += COUPON_ALPHABET[bytes[idx] % COUPON_ALPHABET.length];
    }
    const candidate = cleanPrefix ? `${cleanPrefix}-${randomPart}` : randomPart;
    const existing = await prisma.coupon.findFirst({
      where: { code: { equals: candidate, mode: "insensitive" } },
      select: { id: true },
    });
    if (!existing) return candidate;
  }

  throw new Error("Unable to generate a unique coupon code after multiple attempts.");
}

// Evaluates a seller-specific coupon against the buyer's cart items for that seller using integer-cent arithmetic.
export async function validateCouponForSellerItems({
  rawCode,
  sellerGroupsById,
  userID,
  now = new Date(),
  tx = prisma,
}) {
  const normalizedCode = normalizeCouponCode(rawCode);
  if (!normalizedCode) {
    return { ok: false, error: "Enter a promotional code to apply." };
  }

  const matchedCoupons = await tx.coupon.findMany({
    where: {
      code: { equals: normalizedCode, mode: "insensitive" },
    },
    include: {
      seller: { select: { id: true, storeName: true, status: true } },
      listings: { select: { listingId: true } },
      _count: { select: { redemptions: true } },
    },
  });

  if (matchedCoupons.length === 0) {
    return { ok: false, error: `Promo code "${normalizedCode}" was not found.` };
  }

  // Prefer the coupon whose owning seller is present in the buyer's cart (handles legacy non-globally-unique codes safely).
  const coupon =
    matchedCoupons.find((candidate) => sellerGroupsById.has(candidate.sellerId)) ??
    matchedCoupons[0];

  if (coupon.status !== "ACTIVE" || coupon.seller.status !== "ACTIVE") {
    return { ok: false, error: `Promo code "${coupon.code}" is currently inactive.` };
  }
  if (coupon.startsAt > now) {
    return { ok: false, error: `Promo code "${coupon.code}" is not active yet.` };
  }
  if (coupon.expiresAt < now) {
    return { ok: false, error: `Promo code "${coupon.code}" has expired.` };
  }

  const sellerGroup = sellerGroupsById.get(coupon.sellerId);
  if (!sellerGroup) {
    return {
      ok: false,
      error: `"${coupon.code}" only applies to sneakers from ${coupon.seller.storeName}.`,
    };
  }

  if (coupon.maxRedemptions !== null && coupon._count.redemptions >= coupon.maxRedemptions) {
    return {
      ok: false,
      error: `Promo code "${coupon.code}" has reached its redemption limit.`,
    };
  }

  const userRedemptionCount = await tx.couponRedemption.count({
    where: {
      couponId: coupon.id,
      userId: Number(userID),
    },
  });
  if (userRedemptionCount >= coupon.maxPerCustomer) {
    return {
      ok: false,
      error: `You have already used "${coupon.code}" the maximum number of times.`,
    };
  }

  const allowedListingIds = new Set((coupon.listings ?? []).map((row) => row.listingId));
  const eligibleItems = coupon.appliesToAllListings
    ? sellerGroup.items
    : sellerGroup.items.filter((item) => allowedListingIds.has(item.listingId));

  if (eligibleItems.length === 0) {
    return {
      ok: false,
      error: `"${coupon.code}" does not apply to the selected ${coupon.seller.storeName} sneakers in your cart.`,
    };
  }

  const eligibleSubtotalCents = eligibleItems.reduce(
    (sum, item) => sum + item.lineTotalCents,
    0,
  );
  const minimumSpendCents =
    coupon.minimumSpend !== null ? Math.round(Number(coupon.minimumSpend) * 100) : 0;

  if (minimumSpendCents > 0 && eligibleSubtotalCents < minimumSpendCents) {
    return {
      ok: false,
      error: `"${coupon.code}" requires at least ${formatZarPrice(
        minimumSpendCents / 100,
      )} on eligible ${coupon.seller.storeName} items.`,
    };
  }

  let discountCents = 0;
  const discountValue = Number(coupon.discountValue);
  if (coupon.discountType === "PERCENTAGE") {
    discountCents = Math.round((eligibleSubtotalCents * discountValue) / 100);
  } else {
    discountCents = Math.round(discountValue * 100);
  }
  discountCents = Math.max(0, Math.min(eligibleSubtotalCents, discountCents));

  if (discountCents <= 0) {
    return { ok: false, error: `Promo code "${coupon.code}" does not reduce your current cart total.` };
  }

  return {
    ok: true,
    coupon: {
      id: coupon.id,
      code: normalizeCouponCode(coupon.code),
      description: coupon.description ?? null,
      discountType: coupon.discountType,
      discountValue,
      minimumSpend: coupon.minimumSpend !== null ? Number(coupon.minimumSpend) : null,
      appliesToAllListings: coupon.appliesToAllListings,
      sellerId: coupon.sellerId,
      sellerStoreName: coupon.seller.storeName,
      eligibleListingIds: eligibleItems.map((item) => item.listingId),
      eligibleSubtotalCents,
      discountCents,
    },
  };
}

// Distributes a seller-level coupon discount proportionally across eligible line items using exact integer cents.
export function allocateSellerCouponDiscountToItems(eligibleItems, totalDiscountCents) {
  const allocations = new Map();
  if (!eligibleItems.length || totalDiscountCents <= 0) return allocations;

  const eligibleSubtotalCents = eligibleItems.reduce((sum, item) => sum + item.lineTotalCents, 0);
  if (eligibleSubtotalCents <= 0) return allocations;

  let remainingCents = Math.min(totalDiscountCents, eligibleSubtotalCents);
  eligibleItems.forEach((item, index) => {
    if (index === eligibleItems.length - 1) {
      allocations.set(item.inventoryId, Math.min(remainingCents, item.lineTotalCents));
      return;
    }
    const share = Math.min(
      item.lineTotalCents,
      Math.round((totalDiscountCents * item.lineTotalCents) / eligibleSubtotalCents),
    );
    allocations.set(item.inventoryId, share);
    remainingCents = Math.max(0, remainingCents - share);
  });

  return allocations;
}

// Builds the authoritative server-side Cart snapshot with seller groups, active sale pricing, coupons, commission breakdown, and addresses.
export async function buildCartSnapshot(userID, rawCouponCodes = []) {
  const numericUserId = Number(userID);
  if (!Number.isSafeInteger(numericUserId) || numericUserId <= 0) {
    return null;
  }

  const [rawItems, addresses, draftOrder, defaultAddress, userRecord] = await Promise.all([
    getAllCartitems(numericUserId),
    getUserAddresses(numericUserId),
    getOrder(numericUserId),
    getFirstCreatedAddress(numericUserId),
    prisma.user.findUnique({
      where: { id: numericUserId },
      select: { name: true },
    }),
  ]);

  const rawFirstName = String(userRecord?.name ?? "")
    .trim()
    .split(/\s+/)[0];
  const userFirstName = rawFirstName || null;

  const sellerGroupsMap = new Map();
  const stockIssues = [];

  for (const item of rawItems) {
    const seller = item.seller;
    const product = item.product;
    const listing = item.listing;
    const colorway = item.colorway;
    const inventory = item.inventory;

    const unitPriceCents = item.unitPrice.cents;
    const originalUnitPriceCents = item.unitPrice.originalCents;
    const lineTotalCents = unitPriceCents * item.quantity;
    const originalLineTotalCents = originalUnitPriceCents * item.quantity;
    const listingSavingsCents = Math.max(0, originalLineTotalCents - lineTotalCents);
    const availableStock = Number(inventory.quantity ?? 0);
    const isListingActive = listing.status === "ACTIVE" && seller.status === "ACTIVE";
    const exceedsStock = item.quantity > availableStock;
    const isUnavailable = !isListingActive || availableStock <= 0;

    if (isUnavailable) {
      stockIssues.push({
        inventoryId: item.inventoryId,
        type: "UNAVAILABLE",
        message: `${product.name} (UK ${Number(inventory.size)}) from ${seller.storeName} is no longer available.`,
      });
    } else if (exceedsStock) {
      stockIssues.push({
        inventoryId: item.inventoryId,
        type: "EXCEEDS_STOCK",
        message: `Only ${availableStock} ${availableStock === 1 ? "pair" : "pairs"} available in UK ${Number(
          inventory.size,
        )} for ${product.name}.`,
      });
    }

    const activeSub = seller.subscriptions?.[0] ?? null;
    const commissionRate = activeSub?.plan ? Number(activeSub.plan.commissionRate) : 0;
    const planName = activeSub?.plan?.name ?? "Standard";

    const slug = slugifySneakerName(product.name);
    const href = `/shop/${listing.id}-${slug}?colorway=${encodeURIComponent(
      colorway.id,
    )}`;

    const mappedItem = {
      id: item.id,
      inventoryId: item.inventoryId,
      listingId: listing.id,
      productId: product.id,
      productName: product.name,
      brand: product.brand,
      category: product.category,
      colorwayId: colorway.id,
      colorwayName: colorway.name,
      color: colorway.color,
      colorHex: colorway.colorHex ?? null,
      size: Number(inventory.size),
      quantity: item.quantity,
      availableStock,
      isUnavailable,
      exceedsStock,
      sellerId: seller.id,
      sellerStoreName: seller.storeName,
      sellerStoreSlug: seller.storeSlug,
      sellerLogo: seller.logo ?? null,
      imageUrl: item.primaryImage,
      images: item.imageUrls,
      href,
      isWishlisted: item.isWishlisted,
      unitPriceCents,
      originalUnitPriceCents,
      discountPercent: item.unitPrice.discountPercent ?? 0,
      isOnSale: Boolean(item.unitPrice.isOnSale),
      lineTotalCents,
      originalLineTotalCents,
      listingSavingsCents,
    };

    if (!sellerGroupsMap.has(seller.id)) {
      sellerGroupsMap.set(seller.id, {
        sellerId: seller.id,
        storeName: seller.storeName,
        storeSlug: seller.storeSlug,
        logo: seller.logo ?? null,
        commissionRate,
        planName,
        items: [],
        pairCount: 0,
        merchandiseSubtotalCents: 0,
        originalSubtotalCents: 0,
        listingSavingsCents: 0,
        couponDiscountCents: 0,
        appliedCoupon: null,
      });
    }

    const group = sellerGroupsMap.get(seller.id);
    group.items.push(mappedItem);
    group.pairCount += mappedItem.quantity;
    group.merchandiseSubtotalCents += mappedItem.lineTotalCents;
    group.originalSubtotalCents += mappedItem.originalLineTotalCents;
    group.listingSavingsCents += mappedItem.listingSavingsCents;
  }

  // Validate and apply seller-specific coupons (at most one active coupon per seller).
  const uniqueRequestedCodes = [
    ...new Set((Array.isArray(rawCouponCodes) ? rawCouponCodes : []).map(normalizeCouponCode).filter(Boolean)),
  ];
  const appliedCouponsBySeller = new Map();
  const couponErrors = [];
  const now = new Date();

  for (const code of uniqueRequestedCodes) {
    const result = await validateCouponForSellerItems({
      rawCode: code,
      sellerGroupsById: sellerGroupsMap,
      userID: numericUserId,
      now,
    });
    if (result.ok) {
      appliedCouponsBySeller.set(result.coupon.sellerId, result.coupon);
    } else {
      couponErrors.push({ code, message: result.error });
    }
  }

  const sellerGroups = [];
  const sellerBreakdown = [];

  for (const group of sellerGroupsMap.values()) {
    const appliedCoupon = appliedCouponsBySeller.get(group.sellerId) ?? null;
    const couponDiscountCents = appliedCoupon ? appliedCoupon.discountCents : 0;
    const buyerMerchandisePayableCents = Math.max(
      0,
      group.merchandiseSubtotalCents - couponDiscountCents,
    );
    const commissionCents = Math.round(
      (buyerMerchandisePayableCents * group.commissionRate) / 100,
    );
    const estimatedSellerNetCents = Math.max(0, buyerMerchandisePayableCents - commissionCents);

    const enrichedGroup = {
      ...group,
      appliedCoupon,
      couponDiscountCents,
      buyerMerchandisePayableCents,
      commissionCents,
      estimatedSellerNetCents,
    };

    sellerGroups.push(enrichedGroup);
    sellerBreakdown.push({
      sellerId: group.sellerId,
      storeName: group.storeName,
      storeSlug: group.storeSlug,
      logo: group.logo,
      planName: group.planName,
      itemCount: group.pairCount,
      distinctLineCount: group.items.length,
      merchandiseSubtotalCents: group.merchandiseSubtotalCents,
      couponDiscountCents,
      couponCode: appliedCoupon?.code ?? null,
      buyerPayableCents: buyerMerchandisePayableCents,
      commissionRate: group.commissionRate,
      commissionCents,
      estimatedSellerNetCents,
    });
  }

  const distinctItemCount = rawItems.length;
  const totalPairCount = sellerGroups.reduce((sum, group) => sum + group.pairCount, 0);
  const uniqueSellerCount = sellerGroups.length;

  const originalSubtotalCents = sellerGroups.reduce(
    (sum, group) => sum + group.originalSubtotalCents,
    0,
  );
  const merchandiseSubtotalCents = sellerGroups.reduce(
    (sum, group) => sum + group.merchandiseSubtotalCents,
    0,
  );
  const listingSavingsCents = sellerGroups.reduce(
    (sum, group) => sum + group.listingSavingsCents,
    0,
  );
  const couponDiscountCents = sellerGroups.reduce(
    (sum, group) => sum + group.couponDiscountCents,
    0,
  );
  const estimatedTotalCents = Math.max(0, merchandiseSubtotalCents - couponDiscountCents);
  const totalCommissionCents = sellerBreakdown.reduce(
    (sum, row) => sum + row.commissionCents,
    0,
  );
  const totalEstimatedSellerNetCents = sellerBreakdown.reduce(
    (sum, row) => sum + row.estimatedSellerNetCents,
    0,
  );

  const selectedAddressId =
    addresses.find((addr) => addr.id === draftOrder?.addressID)?.id ??
    defaultAddress?.id ??
    addresses[0]?.id ??
    null;

  return {
    authenticated: true,
    userFirstName,
    distinctItemCount,
    totalPairCount,
    uniqueSellerCount,
    sellerGroups,
    sellerBreakdown,
    appliedCoupons: [...appliedCouponsBySeller.values()],
    couponErrors,
    stockIssues,
    canCheckout: distinctItemCount > 0 && stockIssues.length === 0,
    pricing: {
      originalSubtotalCents,
      merchandiseSubtotalCents,
      listingSavingsCents,
      couponDiscountCents,
      totalDiscountCents: listingSavingsCents + couponDiscountCents,
      estimatedTotalCents,
      totalCommissionCents,
      totalEstimatedSellerNetCents,
      shippingLabel: "Calculated at checkout",
    },
    addresses: addresses.map((addr) => ({
      id: addr.id,
      street: addr.street,
      city: addr.city,
      postalCode: addr.postalCode,
      country: addr.country,
    })),
    selectedAddressId,
    cartProductIds: [...new Set(rawItems.map((item) => item.product.id))],
  };
}

// Fetches real catalog sneaker recommendations excluding products already in the buyer's cart.
export async function getCartRecommendations(userID, excludeProductIds = [], limit = 4) {
  const excluded = new Set(excludeProductIds.map(Number));
  const catalog = await getProducts(
    [],
    [],
    [],
    [],
    undefined,
    undefined,
    ["In stock"],
    "All",
    undefined,
    userID,
  );

  const filtered = catalog.filter(
    (product) => !excluded.has(Number(product.productId)) && Array.isArray(product.image) && product.image.length > 0,
  );

  // Pick a diverse brand mix across the top 4 recommendations.
  const picked = [];
  const usedBrands = new Set();
  for (const item of filtered) {
    if (picked.length >= limit) break;
    if (!usedBrands.has(item.brand)) {
      picked.push(item);
      usedBrands.add(item.brand);
    }
  }
  for (const item of filtered) {
    if (picked.length >= limit) break;
    if (!picked.some((p) => p.productId === item.productId)) {
      picked.push(item);
    }
  }

  return picked.map((item) => ({
    ...item,
    createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : item.createdAt,
    updatedAt: item.updatedAt instanceof Date ? item.updatedAt.toISOString() : item.updatedAt,
    saleStartsAt:
      item.saleStartsAt instanceof Date ? item.saleStartsAt.toISOString() : item.saleStartsAt ?? null,
    saleEndsAt:
      item.saleEndsAt instanceof Date ? item.saleEndsAt.toISOString() : item.saleEndsAt ?? null,
    colorways: (item.colorways ?? []).map((cw) => ({
      ...cw,
      images: (cw.images ?? []).map((img) => ({
        id: img.id,
        url: img.url,
        title: img.title ?? null,
        altText: img.altText ?? null,
        type: img.type,
        sortOrder: img.sortOrder,
      })),
    })),
  }));
}
