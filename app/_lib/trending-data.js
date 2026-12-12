import crypto from "node:crypto";
import { isValidMediaUrl, prisma } from "./data-service";
import { slugifySneakerName } from "./sneaker-card-utils";

export function pickInitialHeroSlideIndex(count = 4) {
  const safeCount = Number.isInteger(count) && count > 0 ? count : 1;
  return crypto.randomInt(safeCount);
}

export const TRENDING_WINDOW_DAYS = 7;
export const TRENDING_WEIGHTS = Object.freeze({
  view: 1,
  wishlist: 3,
  cart: 4,
  purchase: 8,
});

const DAY_MS = 24 * 60 * 60 * 1000;
const COMPLETED_ORDER_STATUSES = ["PAID", "PACKED", "SHIPPED", "DELIVERED"];
const VALID_PAYMENT_STATUSES = new Set(["SUCCEEDED", "PARTIALLY_REFUNDED"]);

// Minimum thresholds for Gaining Momentum so tiny 1-event noise never tops the chart.
const MOMENTUM_MIN_SCORE_WITH_BASELINE = 4;
const MOMENTUM_MIN_SCORE_BREAKOUT = 6;
const MOMENTUM_MIN_GROWTH_PERCENT = 15;
const MOMENTUM_ZERO_PREV_BASELINE = 4;

function getEditorialSubtitle(product) {
  const brand = String(product.brand ?? "").toLowerCase();
  const category = String(product.category ?? "").trim();
  const name = String(product.name ?? "").toLowerCase();

  if (name.includes("air force")) return "Heritage Court Icon";
  if (name.includes("jordan 1") || name.includes("retro high")) return "Archival Court Classic";
  if (name.includes("samba") || name.includes("gazelle") || name.includes("spezial")) {
    return "Terrace Classic";
  }
  if (name.includes("dunk")) return "Heritage Low-Top";
  if (
    name.includes("shox") ||
    name.includes("air max") ||
    name.includes("9060") ||
    name.includes("kayano")
  ) {
    return "Technical Runner";
  }
  if (name.includes("chuck")) return "Canvas Original";
  if (name.includes("old skool")) return "Skate Heritage";
  if (name.includes("club c")) return "Vintage Court";
  if (brand === "timberland" || brand === "palladium" || category.toLowerCase() === "boots") {
    return "All-Weather Utility";
  }
  if (category.toLowerCase() === "football boots") return "Pitch Heritage";
  if (category.toLowerCase() === "loafers") return "Refined Everyday";
  return category || "Curated Silhouette";
}

function extractProductImagePool(product) {
  const urls = [];
  const seen = new Set();
  const pushUrl = (url) => {
    if (isValidMediaUrl(url)) {
      const clean = url.trim();
      if (!seen.has(clean)) {
        seen.add(clean);
        urls.push(clean);
      }
    }
  };

  for (const listing of product.listings ?? []) {
    for (const lc of listing.colorways ?? []) {
      const sorted = [...(lc.images ?? [])].sort((left, right) => {
        const mainOrder = (left.type === "MAIN" ? 0 : 1) - (right.type === "MAIN" ? 0 : 1);
        return mainOrder || (left.sortOrder ?? 0) - (right.sortOrder ?? 0);
      });
      for (const img of sorted) pushUrl(img.url);
    }
    for (const extra of listing.additionalImages ?? []) pushUrl(extra.url);
  }

  return urls;
}

function resolveProductHref(product) {
  const activeListings = product.listings ?? [];
  for (const listing of activeListings) {
    const photographedColorway = (listing.colorways ?? []).find((lc) =>
      (lc.images ?? []).some((img) => isValidMediaUrl(img.url)),
    );
    if (photographedColorway) {
      const slug = slugifySneakerName(product.name);
      return `/shop/${listing.id}-${slug}?colorway=${encodeURIComponent(
        photographedColorway.productColorwayId,
      )}`;
    }
  }
  if (activeListings[0]) {
    return `/shop/${activeListings[0].id}-${slugifySneakerName(product.name)}`;
  }
  return `/shop?search=${encodeURIComponent(product.name)}`;
}

function mapCanonicalProduct(product) {
  const images = extractProductImagePool(product);
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category,
    subtitle: getEditorialSubtitle(product),
    imageUrl: images[0] ?? null,
    images,
    href: resolveProductHref(product),
  };
}

function createEmptyAccumulator() {
  return {
    viewsCurrent: 0,
    viewsPrevious: 0,
    wishlistUsersCurrent: new Set(),
    wishlistUsersPrevious: new Set(),
    cartUsersCurrent: new Set(),
    cartUsersPrevious: new Set(),
    purchasesCurrent: 0,
    purchasesPrevious: 0,
  };
}

function getOrCreateStats(statsMap, productId) {
  if (!statsMap.has(productId)) {
    statsMap.set(productId, createEmptyAccumulator());
  }
  return statsMap.get(productId);
}

function computeWeightedScore({ views, wishlists, cartAdds, purchases }) {
  return (
    views * TRENDING_WEIGHTS.view +
    wishlists * TRENDING_WEIGHTS.wishlist +
    cartAdds * TRENDING_WEIGHTS.cart +
    purchases * TRENDING_WEIGHTS.purchase
  );
}

// Resolves the canonical paid timestamp for a completed order, excluding cancelled/failed/fully refunded orders.
function getValidOrderTimestamp(order) {
  if (!COMPLETED_ORDER_STATUSES.includes(order.status)) return null;
  if ((order.refunds?.length ?? 0) > 0) return null;

  const validPayments = (order.payments ?? []).filter((payment) =>
    VALID_PAYMENT_STATUSES.has(payment.status),
  );
  if (validPayments.length === 0) return null;

  const paidTimes = validPayments
    .map((payment) => payment.paidAt)
    .filter((date) => date instanceof Date && !Number.isNaN(date.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  return paidTimes[0] ?? order.createdAt;
}

/**
 * Pure aggregation helper that computes all three product-level trending rankings
 * from raw 14-day database activity records (exposing zero private buyer data).
 */
export function buildTrendingRankings({
  products,
  views,
  wishlists,
  cartItems,
  recentOrdersForCartIntent,
  completedOrders,
  now = new Date(),
  limit = 8,
}) {
  const currentStart = new Date(now.getTime() - TRENDING_WINDOW_DAYS * DAY_MS);
  const previousStart = new Date(now.getTime() - TRENDING_WINDOW_DAYS * 2 * DAY_MS);

  const productMap = new Map();
  for (const product of products) {
    productMap.set(product.id, product);
  }

  const statsByProduct = new Map();

  // 1. Product views (1 pt each; deduplicated on write per viewer/product window)
  for (const view of views) {
    if (!productMap.has(view.productId)) continue;
    const ts = view.createdAt;
    if (ts < previousStart || ts > now) continue;
    const stats = getOrCreateStats(statsByProduct, view.productId);
    if (ts >= currentStart) stats.viewsCurrent += 1;
    else stats.viewsPrevious += 1;
  }

  // 2. Wishlist additions (3 pts each; counted per unique user per period)
  for (const item of wishlists) {
    if (!productMap.has(item.productId)) continue;
    const ts = item.createdAt;
    if (ts < previousStart || ts > now) continue;
    const stats = getOrCreateStats(statsByProduct, item.productId);
    if (ts >= currentStart) stats.wishlistUsersCurrent.add(item.userId);
    else stats.wishlistUsersPrevious.add(item.userId);
  }

  // 3. Add-to-cart activity (4 pts each; unique buyers per Product per period)
  for (const cartItem of cartItems) {
    const productId = cartItem.inventory?.listingColorway?.listing?.productId;
    const userId = cartItem.cart?.userID;
    if (!productId || !userId || !productMap.has(productId)) continue;
    const ts = cartItem.createdAt;
    if (ts < previousStart || ts > now) continue;
    const stats = getOrCreateStats(statsByProduct, productId);
    if (ts >= currentStart) stats.cartUsersCurrent.add(userId);
    else stats.cartUsersPrevious.add(userId);
  }

  // Preserve cart-addition signal for buyers whose cart rows were cleared after checkout.
  for (const order of recentOrdersForCartIntent) {
    const ts = order.createdAt;
    if (ts < previousStart || ts > now) continue;
    const userId = order.userID;
    if (!userId) continue;
    for (const sellerOrder of order.sellerOrders ?? []) {
      for (const item of sellerOrder.items ?? []) {
        const productId = item.listing?.productId;
        if (!productId || !productMap.has(productId)) continue;
        const stats = getOrCreateStats(statsByProduct, productId);
        if (ts >= currentStart) stats.cartUsersCurrent.add(userId);
        else stats.cartUsersPrevious.add(userId);
      }
    }
  }

  // 4. Completed purchases (8 pts per net unit; excludes cancelled, failed, refunded, returned)
  for (const order of completedOrders) {
    const purchaseAt = getValidOrderTimestamp(order);
    if (!purchaseAt || purchaseAt < previousStart || purchaseAt > now) continue;
    const isCurrent = purchaseAt >= currentStart;

    for (const sellerOrder of order.sellerOrders ?? []) {
      if (!COMPLETED_ORDER_STATUSES.includes(sellerOrder.status)) continue;
      if ((sellerOrder.refunds?.length ?? 0) > 0) continue;

      for (const item of sellerOrder.items ?? []) {
        const productId = item.listing?.productId;
        if (!productId || !productMap.has(productId)) continue;
        if ((item.refunds?.length ?? 0) > 0) continue;

        const completedReturnedQty = (item.returnRequests ?? []).reduce(
          (sum, req) => sum + (Number(req.quantity) || 0),
          0,
        );
        const netQuantity = Math.max(0, (Number(item.quantity) || 0) - completedReturnedQty);
        if (netQuantity <= 0) continue;

        const stats = getOrCreateStats(statsByProduct, productId);
        if (isCurrent) stats.purchasesCurrent += netQuantity;
        else stats.purchasesPrevious += netQuantity;
      }
    }
  }

  const summaries = [];
  for (const [productId, stats] of statsByProduct.entries()) {
    const product = productMap.get(productId);
    if (!product) continue;

    const currentMetrics = {
      views: stats.viewsCurrent,
      wishlists: stats.wishlistUsersCurrent.size,
      cartAdds: stats.cartUsersCurrent.size,
      purchases: stats.purchasesCurrent,
    };
    const previousMetrics = {
      views: stats.viewsPrevious,
      wishlists: stats.wishlistUsersPrevious.size,
      cartAdds: stats.cartUsersPrevious.size,
      purchases: stats.purchasesPrevious,
    };

    const currentScore = computeWeightedScore(currentMetrics);
    const previousScore = computeWeightedScore(previousMetrics);
    const currentEvents =
      currentMetrics.views +
      currentMetrics.wishlists +
      currentMetrics.cartAdds +
      currentMetrics.purchases;
    const previousEvents =
      previousMetrics.views +
      previousMetrics.wishlists +
      previousMetrics.cartAdds +
      previousMetrics.purchases;

    summaries.push({
      product,
      currentMetrics,
      previousMetrics,
      currentScore,
      previousScore,
      currentEvents,
      previousEvents,
    });
  }

  // Ranking 1: Trending Right Now (last 7 days weighted score)
  const trendingRightNow = summaries
    .filter((entry) => entry.currentScore > 0)
    .sort(
      (left, right) =>
        right.currentScore - left.currentScore ||
        right.currentMetrics.purchases - left.currentMetrics.purchases ||
        right.currentMetrics.cartAdds - left.currentMetrics.cartAdds ||
        right.currentMetrics.wishlists - left.currentMetrics.wishlists ||
        right.currentMetrics.views - left.currentMetrics.views ||
        left.product.name.localeCompare(right.product.name),
    )
    .slice(0, limit)
    .map((entry, index) => ({
      rank: index + 1,
      product: entry.product,
      score: entry.currentScore,
      metrics: entry.currentMetrics,
      isPreview: false,
    }));

  const topTrendingIds = new Set(trendingRightNow.slice(0, 2).map((item) => item.product.id));

  // Ranking 2: Gaining Momentum (current 7d vs previous 7d growth %)
  // Guard division-by-zero when previousScore === 0 and apply minimum activity thresholds.
  const momentumCandidates = [];
  for (const entry of summaries) {
    const { currentScore, previousScore, currentEvents } = entry;
    if (currentScore <= previousScore) continue;

    if (previousScore > 0) {
      if (currentScore < MOMENTUM_MIN_SCORE_WITH_BASELINE) continue;
      const growthPercent = Math.round(((currentScore - previousScore) / previousScore) * 100);
      if (growthPercent < MOMENTUM_MIN_GROWTH_PERCENT) continue;

      momentumCandidates.push({
        product: entry.product,
        currentScore,
        previousScore,
        netDelta: currentScore - previousScore,
        growthPercent,
        isBreakout: false,
        metrics: entry.currentMetrics,
        previousMetrics: entry.previousMetrics,
      });
    } else {
      // Division-by-zero guard: require higher activity threshold so 1-event noise never tops the chart.
      if (currentScore < MOMENTUM_MIN_SCORE_BREAKOUT && currentEvents < 2) continue;
      const boundedGrowthPercent = Math.min(
        999,
        Math.round((currentScore / MOMENTUM_ZERO_PREV_BASELINE) * 100),
      );
      momentumCandidates.push({
        product: entry.product,
        currentScore,
        previousScore: 0,
        netDelta: currentScore,
        growthPercent: boundedGrowthPercent,
        isBreakout: true,
        metrics: entry.currentMetrics,
        previousMetrics: entry.previousMetrics,
      });
    }
  }

  // Prioritize real baseline-to-current percentage jumps first, then velocity/breakouts,
  // and diversify away from simply mirroring the top spots of Trending Right Now when alternatives exist.
  const sortedMomentum = [...momentumCandidates].sort((left, right) => {
    // Returning-baseline risers always surface ahead of zero-baseline breakouts.
    if (left.isBreakout !== right.isBreakout) {
      return left.isBreakout ? 1 : -1;
    }
    // For equal breakout tier with enough candidates, avoid cloning top #1-#2 of Trending Right Now.
    if (momentumCandidates.length > limit) {
      const leftMirror = topTrendingIds.has(left.product.id) && left.isBreakout;
      const rightMirror = topTrendingIds.has(right.product.id) && right.isBreakout;
      if (leftMirror !== rightMirror) return leftMirror ? 1 : -1;
    }
    return (
      right.growthPercent - left.growthPercent ||
      right.netDelta - left.netDelta ||
      right.currentScore - left.currentScore ||
      left.product.name.localeCompare(right.product.name)
    );
  });

  const gainingMomentum = sortedMomentum.slice(0, limit).map((entry, index) => ({
    rank: index + 1,
    product: entry.product,
    growthPercent: entry.growthPercent,
    isBreakout: entry.isBreakout,
    currentScore: entry.currentScore,
    previousScore: entry.previousScore,
    netDelta: entry.netDelta,
    metrics: entry.metrics,
    isPreview: false,
  }));

  // Ranking 3A: Most Wanted — Most Added to Cart (last 7 days, unique users)
  const mostAddedToCart = summaries
    .filter((entry) => entry.currentMetrics.cartAdds > 0)
    .sort(
      (left, right) =>
        right.currentMetrics.cartAdds - left.currentMetrics.cartAdds ||
        right.currentMetrics.purchases - left.currentMetrics.purchases ||
        right.currentScore - left.currentScore ||
        left.product.name.localeCompare(right.product.name),
    )
    .slice(0, limit)
    .map((entry, index) => ({
      rank: index + 1,
      product: entry.product,
      uniqueUsers: entry.currentMetrics.cartAdds,
      metrics: entry.currentMetrics,
      isPreview: false,
    }));

  // Ranking 3B: Most Wanted — Most Wishlisted (last 7 days, unique users)
  const mostWishlisted = summaries
    .filter((entry) => entry.currentMetrics.wishlists > 0)
    .sort(
      (left, right) =>
        right.currentMetrics.wishlists - left.currentMetrics.wishlists ||
        right.currentScore - left.currentScore ||
        left.product.name.localeCompare(right.product.name),
    )
    .slice(0, limit)
    .map((entry, index) => ({
      rank: index + 1,
      product: entry.product,
      uniqueUsers: entry.currentMetrics.wishlists,
      metrics: entry.currentMetrics,
      isPreview: false,
    }));

  // Top up sparse charts with curated placeholder activity using real catalog sneakers until real user traffic fills them.
  const enriched = enrichSparseChartsWithPreviewData({
    products,
    trendingRightNow,
    gainingMomentum,
    mostAddedToCart,
    mostWishlisted,
  });

  return {
    windowDays: TRENDING_WINDOW_DAYS,
    generatedAt: now.toISOString(),
    weights: TRENDING_WEIGHTS,
    trendingRightNow: enriched.trendingRightNow,
    gainingMomentum: enriched.gainingMomentum,
    mostWanted: {
      mostAddedToCart: enriched.mostAddedToCart,
      mostWishlisted: enriched.mostWishlisted,
    },
  };
}

function selectDiverseCatalogPool(products, excludeIds = new Set(), count = 4) {
  const candidates = products.filter(
    (product) => Boolean(product.imageUrl) && !excludeIds.has(product.id),
  );
  const byBrand = new Map();
  for (const product of candidates) {
    const key = product.brand || "Other";
    if (!byBrand.has(key)) byBrand.set(key, []);
    byBrand.get(key).push(product);
  }

  const picked = [];
  const used = new Set();
  const brandKeys = [...byBrand.keys()];
  let round = 0;
  while (picked.length < count && round < 8) {
    let added = false;
    for (const brand of brandKeys) {
      const candidate = byBrand.get(brand)?.[round];
      if (candidate && !used.has(candidate.id)) {
        picked.push(candidate);
        used.add(candidate.id);
        added = true;
        if (picked.length >= count) break;
      }
    }
    if (!added) break;
    round += 1;
  }
  return picked;
}

function enrichSparseChartsWithPreviewData({
  products,
  trendingRightNow,
  gainingMomentum,
  mostAddedToCart,
  mostWishlisted,
}) {
  const minCardsPerChart = 4;

  // 1. Trending Right Now preview fill
  const nextTrending = [...trendingRightNow];
  if (nextTrending.length < minCardsPerChart) {
    const existingIds = new Set(nextTrending.map((item) => item.product.id));
    const fillers = selectDiverseCatalogPool(
      products,
      existingIds,
      minCardsPerChart - nextTrending.length,
    );
    const previewProfiles = [
      { views: 14, wishlists: 3, cartAdds: 2, purchases: 1 },
      { views: 11, wishlists: 2, cartAdds: 2, purchases: 1 },
      { views: 9, wishlists: 3, cartAdds: 1, purchases: 0 },
      { views: 8, wishlists: 2, cartAdds: 1, purchases: 0 },
    ];
    fillers.forEach((product, idx) => {
      const metrics = previewProfiles[idx % previewProfiles.length];
      nextTrending.push({
        rank: nextTrending.length + 1,
        product,
        score: computeWeightedScore(metrics),
        metrics,
        isPreview: true,
      });
    });
  }

  // 2. Gaining Momentum preview fill (pick products distinct from top Trending spots)
  const nextMomentum = [...gainingMomentum];
  if (nextMomentum.length < minCardsPerChart) {
    const excludeIds = new Set([
      ...nextMomentum.map((item) => item.product.id),
      ...nextTrending.slice(0, 3).map((item) => item.product.id),
    ]);
    const fillers = selectDiverseCatalogPool(
      products,
      excludeIds,
      minCardsPerChart - nextMomentum.length,
    );
    const momentumProfiles = [
      { currentScore: 26, previousScore: 10, growthPercent: 160, views: 10, wishlists: 2, cartAdds: 1, purchases: 1 },
      { currentScore: 21, previousScore: 10, growthPercent: 110, views: 9, wishlists: 2, cartAdds: 1, purchases: 0 },
      { currentScore: 18, previousScore: 10, growthPercent: 80, views: 8, wishlists: 2, cartAdds: 1, purchases: 0 },
      { currentScore: 15, previousScore: 10, growthPercent: 50, views: 7, wishlists: 1, cartAdds: 1, purchases: 0 },
    ];
    fillers.forEach((product, idx) => {
      const profile = momentumProfiles[idx % momentumProfiles.length];
      nextMomentum.push({
        rank: nextMomentum.length + 1,
        product,
        growthPercent: profile.growthPercent,
        isBreakout: false,
        currentScore: profile.currentScore,
        previousScore: profile.previousScore,
        netDelta: profile.currentScore - profile.previousScore,
        metrics: {
          views: profile.views,
          wishlists: profile.wishlists,
          cartAdds: profile.cartAdds,
          purchases: profile.purchases,
        },
        isPreview: true,
      });
    });
  }

  // 3A. Most Added to Cart preview fill
  const nextCart = [...mostAddedToCart];
  if (nextCart.length < minCardsPerChart) {
    const existingIds = new Set(nextCart.map((item) => item.product.id));
    const fillers = selectDiverseCatalogPool(
      products,
      existingIds,
      minCardsPerChart - nextCart.length,
    );
    const cartCounts = [4, 3, 2, 2];
    fillers.forEach((product, idx) => {
      const uniqueUsers = cartCounts[idx % cartCounts.length];
      nextCart.push({
        rank: nextCart.length + 1,
        product,
        uniqueUsers,
        metrics: { views: uniqueUsers * 3, wishlists: 1, cartAdds: uniqueUsers, purchases: 0 },
        isPreview: true,
      });
    });
  }

  // 3B. Most Wishlisted preview fill
  const nextWishlist = [...mostWishlisted];
  if (nextWishlist.length < minCardsPerChart) {
    const existingIds = new Set(nextWishlist.map((item) => item.product.id));
    const fillers = selectDiverseCatalogPool(
      products,
      existingIds,
      minCardsPerChart - nextWishlist.length,
    );
    const wishlistCounts = [5, 4, 3, 2];
    fillers.forEach((product, idx) => {
      const uniqueUsers = wishlistCounts[idx % wishlistCounts.length];
      nextWishlist.push({
        rank: nextWishlist.length + 1,
        product,
        uniqueUsers,
        metrics: { views: uniqueUsers * 2, wishlists: uniqueUsers, cartAdds: 1, purchases: 0 },
        isPreview: true,
      });
    });
  }

  return {
    trendingRightNow: nextTrending,
    gainingMomentum: nextMomentum,
    mostAddedToCart: nextCart,
    mostWishlisted: nextWishlist,
  };
}

// Emergency placeholder rankings if PostgreSQL is momentarily unreachable.
export function getFallbackTrendingData() {
  const placeholderProducts = [
    {
      id: -1,
      name: "Air Force 1 '07",
      brand: "Nike",
      category: "Lifestyle",
      subtitle: "Heritage Court Icon",
      imageUrl: "https://d2jbnrzqqvmej7.cloudfront.net/nikeShoes%20noBG.png",
      href: "/shop?brand=Nike",
    },
    {
      id: -2,
      name: "Air Jordan 1 Retro High",
      brand: "Jordan",
      category: "Basketball",
      subtitle: "Archival Court Classic",
      imageUrl: "https://d2jbnrzqqvmej7.cloudfront.net/jordan1-no-bg.png",
      href: "/shop?brand=Jordan",
    },
    {
      id: -3,
      name: "Originals Terrace Low",
      brand: "Adidas",
      category: "Lifestyle",
      subtitle: "Terrace Classic",
      imageUrl: "https://d2jbnrzqqvmej7.cloudfront.net/adidas%20shoe%20NO%20BG.png",
      href: "/shop?brand=Adidas",
    },
    {
      id: -4,
      name: "Jordan Luka 5",
      brand: "Jordan",
      category: "Basketball",
      subtitle: "Performance Court",
      imageUrl: "https://d2jbnrzqqvmej7.cloudfront.net/luka-5no-bg.png",
      href: "/shop?brand=Jordan",
    },
  ];

  const enriched = enrichSparseChartsWithPreviewData({
    products: placeholderProducts,
    trendingRightNow: [],
    gainingMomentum: [],
    mostAddedToCart: [],
    mostWishlisted: [],
  });

  return {
    windowDays: TRENDING_WINDOW_DAYS,
    generatedAt: new Date().toISOString(),
    weights: TRENDING_WEIGHTS,
    trendingRightNow: enriched.trendingRightNow,
    gainingMomentum: enriched.gainingMomentum,
    mostWanted: {
      mostAddedToCart: enriched.mostAddedToCart,
      mostWishlisted: enriched.mostWishlisted,
    },
  };
}

/**
 * Fetches live PostgreSQL activity across the last 14 days and returns canonical
 * Product-level rankings for /trending and GET /api/trending.
 */
export async function getTrendingPageData(options = {}) {
  const now = options.now instanceof Date ? options.now : new Date();
  const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 8;
  const previousStart = new Date(now.getTime() - TRENDING_WINDOW_DAYS * 2 * DAY_MS);

  const [productRows, views, wishlists, cartItems, recentOrdersForCartIntent, completedOrders] =
    await Promise.all([
      prisma.product.findMany({
        where: {
          listings: {
            some: {
              status: { in: ["ACTIVE", "SOLD_OUT"] },
              seller: { status: "ACTIVE" },
            },
          },
        },
        include: {
          listings: {
            where: {
              status: { in: ["ACTIVE", "SOLD_OUT"] },
              seller: { status: "ACTIVE" },
            },
            orderBy: [{ status: "asc" }, { id: "asc" }],
            include: {
              colorways: {
                orderBy: { id: "asc" },
                include: {
                  images: { orderBy: [{ type: "asc" }, { sortOrder: "asc" }] },
                },
              },
              additionalImages: { orderBy: { sortOrder: "asc" } },
            },
          },
        },
        orderBy: [{ brand: "asc" }, { name: "asc" }],
      }),
      typeof prisma.productView?.findMany === "function"
        ? prisma.productView
            .findMany({
              where: { createdAt: { gte: previousStart, lte: now } },
              select: { productId: true, createdAt: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
      prisma.wishlistItem.findMany({
        where: { createdAt: { gte: previousStart, lte: now } },
        select: { productId: true, userId: true, createdAt: true },
      }),
      prisma.cartItems.findMany({
        where: { createdAt: { gte: previousStart, lte: now } },
        select: {
          createdAt: true,
          cart: { select: { userID: true } },
          inventory: {
            select: {
              listingColorway: {
                select: { listing: { select: { productId: true } } },
              },
            },
          },
        },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: previousStart, lte: now },
        },
        select: {
          userID: true,
          createdAt: true,
          sellerOrders: {
            select: {
              items: {
                select: {
                  listing: { select: { productId: true } },
                },
              },
            },
          },
        },
      }),
      prisma.order.findMany({
        where: {
          status: { in: COMPLETED_ORDER_STATUSES },
          OR: [
            { createdAt: { gte: previousStart, lte: now } },
            { payments: { some: { paidAt: { gte: previousStart, lte: now } } } },
          ],
        },
        select: {
          id: true,
          status: true,
          createdAt: true,
          payments: { select: { status: true, paidAt: true } },
          refunds: {
            where: { sellerOrderId: null, orderItemId: null, status: "SUCCEEDED" },
            select: { id: true },
          },
          sellerOrders: {
            where: { status: { in: COMPLETED_ORDER_STATUSES } },
            select: {
              id: true,
              status: true,
              refunds: {
                where: { orderItemId: null, status: "SUCCEEDED" },
                select: { id: true },
              },
              items: {
                select: {
                  id: true,
                  quantity: true,
                  listing: { select: { productId: true } },
                  refunds: {
                    where: { status: "SUCCEEDED" },
                    select: { id: true },
                  },
                  returnRequests: {
                    where: { status: "COMPLETED" },
                    select: { quantity: true },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

  const products = productRows.map(mapCanonicalProduct);

  return buildTrendingRankings({
    products,
    views,
    wishlists,
    cartItems,
    recentOrdersForCartIntent,
    completedOrders,
    now,
    limit,
  });
}
