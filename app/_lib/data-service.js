import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis;

function createPrismaClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

const cachedPrisma = globalForPrisma.__kickflowPrisma;
const hasCurrentModels =
  cachedPrisma &&
  typeof cachedPrisma.productView?.findMany === "function" &&
  typeof cachedPrisma.userAuthIdentity?.findMany === "function";

export const prisma = hasCurrentModels ? cachedPrisma : createPrismaClient();
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__kickflowPrisma = prisma;
}

const listingRelations = (userID) => ({
  product: { include: {
    reviews: { select: { rating: true } },
    ...(userID ? { wishlistItems: { where: { userId: userID }, select: { id: true } } } : {}),
  } },
  seller: { select: { id: true, storeName: true, status: true } },
  colorways: {
    include: {
      productColorway: true,
      inventory: { orderBy: { size: "asc" } },
      images: { orderBy: [{ type: "asc" }, { sortOrder: "asc" }] },
    },
    orderBy: { id: "asc" },
  },
  additionalImages: { orderBy: { sortOrder: "asc" } },
  video: true,
});

export const MAX_EXTRA_PHOTOS = 4;

export function isValidMediaUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  return (
    trimmed.length > 0 &&
    (trimmed.startsWith("https://") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("/"))
  );
}

// Recomputes a listing's total inventory inside an active transaction and keeps Listing.status in sync (ACTIVE vs SOLD_OUT).
export async function syncListingStockStatus(tx, listingId) {
  const id = Number(listingId);
  if (!Number.isSafeInteger(id) || id <= 0) return null;

  const listing = await tx.listing.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!listing || listing.status === "INACTIVE" || listing.status === "SUSPENDED") {
    return listing;
  }

  const aggregate = await tx.inventory.aggregate({
    where: { listingColorway: { listingId: id } },
    _sum: { quantity: true },
  });
  const totalQuantity = aggregate._sum.quantity ?? 0;
  const nextStatus = totalQuantity > 0 ? "ACTIVE" : "SOLD_OUT";

  if (listing.status !== nextStatus) {
    return tx.listing.update({
      where: { id },
      data: { status: nextStatus },
      select: { id: true, status: true },
    });
  }
  return listing;
}

function sortImageRecords(records) {
  return [...records].sort((left, right) => {
    const mainOrder = (left.type === "MAIN" ? 0 : 1) - (right.type === "MAIN" ? 0 : 1);
    return mainOrder || (left.sortOrder ?? 0) - (right.sortOrder ?? 0);
  });
}

function getEffectiveListingCents(listing) {
  try {
    return getListingUnitPrice(listing).cents;
  } catch {
    return Math.round(Number(listing.price ?? 0) * 100);
  }
}

// Converts a listing and its related catalogue, colorway, stock, media, and review records into the stable card shape consumed by the existing shop UI.
function mapListingForMarketplace(listing) {
  const colorways = listing.colorways.map((listingColorway) => ({
    id: listingColorway.id,
    listingId: listing.id,
    productColorwayId: listingColorway.productColorwayId,
    name: listingColorway.productColorway.name,
    color: listingColorway.productColorway.color,
    colorHex: listingColorway.productColorway.colorHex,
    inventory: listingColorway.inventory.map((inventory) => ({
      id: inventory.id,
      size: Number(inventory.size),
      quantity: inventory.quantity,
    })),
    images: sortImageRecords(listingColorway.images),
  }));
  const primaryColorway = colorways.find((colorway) =>
    colorway.inventory.some((inventory) => inventory.quantity > 0),
  ) ?? colorways[0];
  const inventoryOptions = colorways.flatMap((colorway) =>
    colorway.inventory.map((inventory) => ({
      inventoryId: inventory.id,
      listingId: listing.id,
      listingColorwayId: colorway.id,
      productColorwayId: colorway.productColorwayId,
      size: inventory.size,
      quantity: inventory.quantity,
      colorwayName: colorway.name,
      color: colorway.color,
      colorHex: colorway.colorHex,
    })),
  );
  const imageRecords = sortImageRecords([
    ...colorways.flatMap((colorway) => colorway.images),
    ...listing.additionalImages,
  ]);
  const image = [...new Set(imageRecords.map((record) => record.url).filter(Boolean))];
  const quantity = inventoryOptions.reduce((total, inventory) => total + inventory.quantity, 0);
  const ratings = listing.product.reviews.map((review) => review.rating);
  const rate = ratings.length ? ratings.reduce((total, rating) => total + rating, 0) / ratings.length : 0;

  return {
    // Listing IDs are used in the existing product URL and cart form. Catalogue product IDs remain available as productId.
    id: listing.id,
    listingId: listing.id,
    productId: listing.productId,
    sellerId: listing.sellerId,
    sellerStoreName: listing.seller.storeName,
    name: listing.product.name,
    brand: listing.product.brand,
    category: listing.product.category,
    modelNumber: listing.product.modelNumber,
    description: listing.description || listing.product.description,
    conditionNotes: listing.conditionNotes ?? null,
    sizingNotes: listing.sizingNotes ?? null,
    boxIncluded: listing.boxIncluded ?? null,
    color: primaryColorway?.color ?? primaryColorway?.name ?? "",
    primaryColorwayId: primaryColorway?.productColorwayId ?? null,
    colorways,
    inventoryOptions,
    price: Number(listing.price),
    sale: listing.sale,
    discount: listing.discount,
    saleStartsAt: listing.saleStartsAt,
    saleEndsAt: listing.saleEndsAt,
    rate,
    reviewCount: ratings.length,
    stock: quantity > 0 ? "In stock" : "Sold out",
    numRemaining: quantity,
    size: [...new Set(inventoryOptions.map((inventory) => inventory.size))].sort((a, b) => a - b),
    image,
    videoUrl: listing.video?.url ?? null,
    wishlist: Boolean(listing.product.wishlistItems?.length),
    createdAt: listing.createdAt,
    updatedAt: listing.updatedAt,
    isNewArrival: Date.now() - listing.createdAt.getTime() < 1000 * 60 * 60 * 24 * 30,
  };
}

// Groups active seller listings under one canonical Product card for the Shop grid while preserving colorway slides, filters, and lowest in-stock pricing.
function aggregateListingsByProduct(listings, colourFilter = []) {
  const normalizedColourFilter = new Set(
    colourFilter.map((value) => String(value).trim().toLowerCase()).filter(Boolean),
  );
  const grouped = new Map();
  for (const listing of listings) {
    if (!grouped.has(listing.productId)) grouped.set(listing.productId, []);
    grouped.get(listing.productId).push(listing);
  }

  const cards = [];
  for (const [, productListings] of grouped) {
    const mapped = productListings.map((listing) => ({
      raw: listing,
      card: mapListingForMarketplace(listing),
      effectiveCents: getEffectiveListingCents(listing),
    }));

    // Choose the best representative offer: in-stock first, then lowest effective price, then newest.
    mapped.sort((left, right) => {
      const stockOrder = (right.card.numRemaining > 0 ? 1 : 0) - (left.card.numRemaining > 0 ? 1 : 0);
      if (stockOrder !== 0) return stockOrder;
      if (left.effectiveCents !== right.effectiveCents) return left.effectiveCents - right.effectiveCents;
      return left.card.id - right.card.id;
    });

    const primary = mapped[0].card;
    const colorwayMap = new Map();
    const mergedInventory = [];

    for (const { card } of mapped) {
      for (const cw of card.colorways) {
        const validImages = (cw.images ?? []).filter((img) => isValidMediaUrl(img.url));
        if (validImages.length === 0) continue;
        if (
          normalizedColourFilter.size > 0 &&
          !normalizedColourFilter.has(String(cw.color ?? "").trim().toLowerCase()) &&
          !normalizedColourFilter.has(String(cw.name ?? "").trim().toLowerCase())
        ) {
          continue;
        }
        const existing = colorwayMap.get(cw.productColorwayId);
        if (!existing) {
          colorwayMap.set(cw.productColorwayId, {
            ...cw,
            inventory: [...cw.inventory],
            images: [...validImages],
          });
        } else {
          // Prefer the lowest-priced in-stock listing's listingId for this colorway, while merging images and inventory.
          const existingStock = existing.inventory.reduce((sum, inv) => sum + inv.quantity, 0);
          const nextStock = cw.inventory.reduce((sum, inv) => sum + inv.quantity, 0);
          if (existingStock === 0 && nextStock > 0) {
            existing.listingId = cw.listingId;
          }
          const seenImgUrls = new Set(existing.images.map((img) => img.url));
          for (const img of validImages) {
            if (!seenImgUrls.has(img.url)) {
              existing.images.push(img);
              seenImgUrls.add(img.url);
            }
          }
          existing.inventory.push(...cw.inventory);
        }
      }
      mergedInventory.push(...card.inventoryOptions);
    }

    const colorways = [...colorwayMap.values()];
    // Order images so each distinct colorway's primary photo leads the card carousel, followed by extra detail angles.
    const orderedImages = [];
    const seenUrls = new Set();
    const pushUrl = (url) => {
      if (url && !seenUrls.has(url)) {
        seenUrls.add(url);
        orderedImages.push(url);
      }
    };
    for (const cw of colorways) {
      const mainImg = cw.images.find((img) => img.type === "MAIN") ?? cw.images[0];
      if (mainImg?.url) pushUrl(mainImg.url);
    }
    for (const cw of colorways) {
      for (const img of cw.images) pushUrl(img.url);
    }
    for (const { card } of mapped) {
      for (const url of card.image) pushUrl(url);
    }

    const totalRemaining = mergedInventory.reduce((sum, inv) => sum + inv.quantity, 0);
    const availableSizes = [
      ...new Set(mergedInventory.filter((inv) => inv.quantity > 0).map((inv) => inv.size)),
    ].sort((a, b) => a - b);
    const allSizes = [...new Set(mergedInventory.map((inv) => inv.size))].sort((a, b) => a - b);
    const sellerIds = new Set(mapped.map(({ card }) => card.sellerId));
    const latestCreatedAt = mapped.reduce(
      (latest, { card }) => (card.createdAt > latest ? card.createdAt : latest),
      primary.createdAt,
    );
    const primaryColorway = colorways[0] ?? primary.colorways[0];

    cards.push({
      ...primary,
      id: primaryColorway?.listingId ?? primary.id,
      listingId: primaryColorway?.listingId ?? primary.listingId,
      primaryColorwayId: primaryColorway?.productColorwayId ?? primary.primaryColorwayId,
      color: primaryColorway?.color ?? primaryColorway?.name ?? primary.color,
      colorways,
      inventoryOptions: mergedInventory,
      image: orderedImages.length > 0 ? orderedImages : primary.image,
      size: availableSizes.length > 0 ? availableSizes : allSizes,
      numRemaining: totalRemaining,
      stock: totalRemaining > 0 ? "In stock" : "Sold out",
      sellerCount: sellerIds.size,
      colorwayCount: colorways.length,
      createdAt: latestCreatedAt,
      isNewArrival: Date.now() - latestCreatedAt.getTime() < 1000 * 60 * 60 * 24 * 30,
    });
  }

  return cards;
}

// Returns a user by its schema-defined primary key for authenticated server workflows.
export const getUser = async function (userID) {
  return prisma.user.findUnique({ where: { id: Number(userID) } });
};

// Retrieves a public seller listing by listing ID and maps its normalized relations for the existing product detail view.
export const getProduct = async function (productID, userID) {
  const listing = await prisma.listing.findFirst({
    where: {
      id: Number(productID),
      status: "ACTIVE",
      seller: { status: "ACTIVE" },
    },
    include: listingRelations(userID),
  });
  return listing ? mapListingForMarketplace(listing) : null;
};

// Loads the canonical Product along with ALL active multi-seller listings, colorways, inventory, media, and verified reviews for the PDP.
export const getProductDetail = async function (listingOrProductId, userID) {
  const numericId = Number(listingOrProductId);
  if (!Number.isSafeInteger(numericId) || numericId <= 0) return null;

  const clickedListing = await prisma.listing.findFirst({
    where: {
      id: numericId,
      status: { in: ["ACTIVE", "SOLD_OUT"] },
      seller: { status: "ACTIVE" },
    },
    select: { id: true, productId: true },
  });

  const targetProductId = clickedListing?.productId ?? numericId;

  const product = await prisma.product.findUnique({
    where: { id: targetProductId },
    include: {
      colorways: { orderBy: { id: "asc" } },
      reviews: {
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true, avatar: true } },
          orderItem: { select: { size: true, colorwayName: true, sellerStoreName: true } },
        },
      },
      ...(userID ? { wishlistItems: { where: { userId: userID }, select: { id: true } } } : {}),
      listings: {
        where: {
          status: { in: ["ACTIVE", "SOLD_OUT"] },
          seller: { status: "ACTIVE" },
        },
        include: {
          seller: {
            select: {
              id: true,
              storeName: true,
              storeSlug: true,
              businessDescription: true,
              sellingPolicy: true,
              businessType: true,
              country: true,
              province: true,
              city: true,
              locationType: true,
              logo: true,
              website: true,
              verificationStatus: true,
              createdAt: true,
              reviews: {
                orderBy: { createdAt: "desc" },
                include: {
                  user: { select: { name: true, avatar: true } },
                  orderItem: { select: { productName: true, size: true, colorwayName: true } },
                },
              },
            },
          },
          colorways: {
            include: {
              productColorway: true,
              inventory: { orderBy: { size: "asc" } },
              images: { orderBy: [{ type: "asc" }, { sortOrder: "asc" }] },
            },
            orderBy: { id: "asc" },
          },
          additionalImages: { orderBy: { sortOrder: "asc" } },
          video: true,
        },
        orderBy: [{ price: "asc" }, { id: "asc" }],
      },
    },
  });

  if (!product || product.listings.length === 0) return null;

  const sellerIds = [...new Set(product.listings.map((listing) => listing.seller.id))];
  const completedOrders = sellerIds.length
    ? await prisma.sellerOrder.groupBy({
        by: ["sellerId"],
        where: {
          sellerId: { in: sellerIds },
          status: { in: ["PAID", "SHIPPED", "DELIVERED"] },
        },
        _count: { _all: true },
      })
    : [];
  const completedSalesBySeller = new Map(
    completedOrders.map((row) => [row.sellerId, row._count._all]),
  );

  const formatSeller = (seller) => {
    const ratings = seller.reviews.map((review) => review.rating);
    const averageRating = ratings.length
      ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length
      : null;

    return {
      id: seller.id,
      storeName: seller.storeName,
      storeSlug: seller.storeSlug,
      businessDescription: seller.businessDescription?.trim() || null,
      sellingPolicy: seller.sellingPolicy?.trim() || null,
      businessType: seller.businessType?.trim() || null,
      country: seller.country?.trim() || null,
      province: seller.province?.trim() || null,
      city: seller.city?.trim() || null,
      locationType: seller.locationType?.trim() || null,
      logo: seller.logo ?? null,
      website: seller.website ?? null,
      verificationStatus: seller.verificationStatus,
      memberSince: seller.createdAt.toISOString(),
      completedSalesCount: completedSalesBySeller.get(seller.id) ?? 0,
      reviewSummary: {
        averageRating,
        count: ratings.length,
      },
      reviews: seller.reviews.map((review) => ({
        id: review.id,
        rating: review.rating,
        title: review.title?.trim() || null,
        comment: review.comment?.trim() || null,
        createdAt: review.createdAt.toISOString(),
        reviewerName: review.user?.name?.trim() || "Verified Buyer",
        reviewerAvatar: review.user?.avatar ?? null,
        productName: review.orderItem?.productName ?? null,
        size: review.orderItem?.size != null ? Number(review.orderItem.size) : null,
        colorwayName: review.orderItem?.colorwayName ?? null,
      })),
    };
  };

  const colorwayGroupMap = new Map();
  for (const listing of product.listings) {
    const formattedSeller = formatSeller(listing.seller);
    const effectiveCents = getEffectiveListingCents(listing);
    const additionalImages = listing.additionalImages
      .filter((img) => isValidMediaUrl(img.url))
      .slice(0, MAX_EXTRA_PHOTOS)
      .map((img) => ({
        id: img.id,
        url: img.url.trim(),
        title: img.altText?.trim() || null,
        altText: img.altText?.trim() || null,
        type: "ADDITIONAL",
      }));

    for (const lc of listing.colorways) {
      const pcw = lc.productColorway;
      const inventory = lc.inventory
        .map((inv) => ({
          inventoryId: inv.id,
          size: Number(inv.size),
          quantity: inv.quantity,
        }))
        .sort((left, right) => left.size - right.size);
      const totalQuantity = inventory.reduce((sum, inv) => sum + inv.quantity, 0);

      // Strictly require real, seller-uploaded images for this specific colorway (no cross-colorway fallbacks).
      const colorwayImages = sortImageRecords(lc.images)
        .filter((img) => isValidMediaUrl(img.url))
        .map((img) => ({
          url: img.url.trim(),
          title: img.title?.trim() || null,
          altText: img.altText?.trim() || null,
          type: img.type,
        }));

      const seenUrls = new Set();
      const dedupedImages = [];
      for (const img of colorwayImages) {
        if (!seenUrls.has(img.url)) {
          seenUrls.add(img.url);
          dedupedImages.push(img);
        }
      }

      if (dedupedImages.length === 0) continue;

      const offer = {
        listingId: listing.id,
        listingColorwayId: lc.id,
        productColorwayId: pcw.id,
        seller: formattedSeller,
        price: Number(listing.price),
        effectivePriceCents: effectiveCents,
        sale: listing.sale,
        discount: listing.discount,
        saleStartsAt: listing.saleStartsAt ? listing.saleStartsAt.toISOString() : null,
        saleEndsAt: listing.saleEndsAt ? listing.saleEndsAt.toISOString() : null,
        status: listing.status,
        description: listing.description?.trim() || null,
        conditionNotes: listing.conditionNotes?.trim() || null,
        sizingNotes: listing.sizingNotes?.trim() || null,
        boxIncluded: typeof listing.boxIncluded === "boolean" ? listing.boxIncluded : null,
        createdAt: listing.createdAt.toISOString(),
        isNewArrival: Date.now() - listing.createdAt.getTime() < 1000 * 60 * 60 * 24 * 30,
        inventory,
        totalQuantity,
        inStock: listing.status === "ACTIVE" && totalQuantity > 0,
        images: dedupedImages,
        additionalImages,
        videoUrl: isValidMediaUrl(listing.video?.url) ? listing.video.url.trim() : null,
      };

      if (!colorwayGroupMap.has(pcw.id)) {
        colorwayGroupMap.set(pcw.id, {
          productColorwayId: pcw.id,
          name: pcw.name,
          color: pcw.color,
          colorHex: pcw.colorHex ?? null,
          offers: [],
        });
      }
      colorwayGroupMap.get(pcw.id).offers.push(offer);
    }
  }

  const colorwayGroups = [...colorwayGroupMap.values()].map((group) => {
    group.offers.sort((left, right) => {
      const stockOrder = (right.inStock ? 1 : 0) - (left.inStock ? 1 : 0);
      if (stockOrder !== 0) return stockOrder;
      if (left.effectivePriceCents !== right.effectivePriceCents) {
        return left.effectivePriceCents - right.effectivePriceCents;
      }
      const verifiedOrder =
        (right.seller.verificationStatus === "VERIFIED" ? 1 : 0) -
        (left.seller.verificationStatus === "VERIFIED" ? 1 : 0);
      if (verifiedOrder !== 0) return verifiedOrder;
      return left.listingId - right.listingId;
    });
    return {
      ...group,
      inStock: group.offers.some((offer) => offer.inStock),
      lowestEffectivePriceCents: group.offers[0]?.effectivePriceCents ?? 0,
    };
  });

  colorwayGroups.sort((left, right) => {
    const stockOrder = (right.inStock ? 1 : 0) - (left.inStock ? 1 : 0);
    if (stockOrder !== 0) return stockOrder;
    return left.productColorwayId - right.productColorwayId;
  });

  if (colorwayGroups.length === 0) return null;

  const productRatings = product.reviews.map((review) => review.rating);
  const averageRating = productRatings.length
    ? productRatings.reduce((sum, value) => sum + value, 0) / productRatings.length
    : null;

  // Determine the default listing + colorway matching the clicked card.
  let initialColorwayId = colorwayGroups[0].productColorwayId;
  let initialListingId = colorwayGroups[0].offers[0].listingId;
  if (clickedListing) {
    const matchingGroup = colorwayGroups.find((group) =>
      group.offers.some((offer) => offer.listingId === clickedListing.id),
    );
    if (matchingGroup) {
      initialColorwayId = matchingGroup.productColorwayId;
      initialListingId = clickedListing.id;
    }
  }

  return {
    product: {
      id: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      modelNumber: product.modelNumber ?? null,
      description: product.description?.trim() || null,
      wishlist: Boolean(product.wishlistItems?.length),
      reviewSummary: {
        averageRating,
        count: productRatings.length,
      },
      reviews: product.reviews.map((review) => ({
        id: review.id,
        rating: review.rating,
        title: review.title?.trim() || null,
        comment: review.comment?.trim() || null,
        createdAt: review.createdAt.toISOString(),
        reviewerName: review.user?.name?.trim() || "Verified Buyer",
        reviewerAvatar: review.user?.avatar ?? null,
        size: review.orderItem?.size != null ? Number(review.orderItem.size) : null,
        colorwayName: review.orderItem?.colorwayName ?? null,
        sellerStoreName: review.orderItem?.sellerStoreName ?? null,
      })),
    },
    initialListingId,
    initialColorwayId,
    colorwayGroups,
  };
};

// Finds the signed-in user's unique cart using the User-to-Cart relation key.
export const getCart = async function (userID) {
  return prisma.cart.findUnique({ where: { userID: Number(userID) } });
};

// Retrieves a cart row by its composite cart and inventory key, matching CartItems.inventoryId in the new schema.
export const getCartItems = async function (inventoryID, cartID) {
  return prisma.cartItems.findUnique({
    where: {
      cartID_inventoryId: {
        inventoryId: Number(inventoryID),
        cartID: Number(cartID),
      },
    },
  });
};

// Retrieves each cart item through Inventory → ListingColorway → Listing and its catalogue, media, wishlist, and seller records.
export const getAllCartitems = async function (userID) {
  const numericUserId = Number(userID);
  const cart = await getCart(numericUserId);
  if (!cart) return [];

  const now = new Date();
  const items = await prisma.cartItems.findMany({
    where: { cartID: cart.id },
    include: {
      inventory: {
        include: {
          listingColorway: {
            include: {
              productColorway: true,
              images: { orderBy: [{ type: "asc" }, { sortOrder: "asc" }] },
              listing: {
                include: {
                  product: {
                    include: {
                      wishlistItems: {
                        where: { userId: numericUserId },
                        select: { id: true },
                      },
                    },
                  },
                  additionalImages: { orderBy: { sortOrder: "asc" } },
                  seller: {
                    select: {
                      id: true,
                      storeName: true,
                      storeSlug: true,
                      logo: true,
                      status: true,
                      sellingPolicy: true,
                      subscriptions: {
                        where: {
                          status: "ACTIVE",
                          startsAt: { lte: now },
                          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
                        },
                        include: {
                          plan: {
                            select: {
                              code: true,
                              name: true,
                              commissionRate: true,
                            },
                          },
                        },
                        orderBy: { startsAt: "desc" },
                        take: 1,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return items.map((item) => {
    const listingColorway = item.inventory.listingColorway;
    const listing = listingColorway.listing;
    const sortedImages = sortImageRecords(listingColorway.images ?? []);
    const imageUrls = [
      ...sortedImages.map((img) => img.url).filter(isValidMediaUrl),
      ...(listing.additionalImages ?? []).map((img) => img.url).filter(isValidMediaUrl),
    ];
    return {
      ...item,
      listingId: listing.id,
      inventoryId: item.inventoryId,
      product: listing.product,
      listing,
      seller: listing.seller,
      colorway: listingColorway.productColorway,
      images: sortedImages,
      imageUrls,
      primaryImage: imageUrls[0] ?? null,
      isWishlisted: Boolean(listing.product.wishlistItems?.length),
      inventory: item.inventory,
      unitPrice: getListingUnitPrice(listing),
    };
  });
};

// Returns all delivery addresses owned by the authenticated user ordered with the earliest first.
export const getUserAddresses = async function (userID) {
  return prisma.address.findMany({
    where: { userID: Number(userID) },
    orderBy: { createdAt: "asc" },
  });
};

// Returns the user's address by ID; callers must verify that Address.userID matches the authenticated user.
export const getUserAddress = async function (id) {
  return prisma.address.findUnique({ where: { id: Number(id) } });
};

// Selects the earliest address for the checkout default while preserving the existing address selection workflow.
export const getFirstCreatedAddress = async function (userID) {
  return prisma.address.findFirst({
    orderBy: { createdAt: "asc" },
    where: { userID: Number(userID) },
  });
};

// Checks for an address duplicate using the Address scalar fields and authenticated user ID.
export const getDuplicateAddress = async function (country, postalCode, city, street, userID) {
  return prisma.address.findFirst({
    where: { country, postalCode: Number(postalCode), city, street, userID: Number(userID) },
  });
};

// Calculates cart value from listing prices and listing sale discounts using integer cents to avoid float-total drift.
export const getTotalProductPrice = async function (userID) {
  const items = await getAllCartitems(userID);
  const totalCents = items.reduce((total, item) => total + item.unitPrice.cents * item.quantity, 0);
  return totalCents / 100;
};

// Finds the latest pending order without seller orders, which represents an address-selected checkout draft.
export const getOrder = async function (userID) {
  return prisma.order.findFirst({
    where: { userID: Number(userID), status: "PENDING", sellerOrders: { none: {} } },
    orderBy: { createdAt: "desc" },
  });
};

// Builds a public product listing query across normalized Product, ProductColorway, ListingColorway, Inventory, and Listing relations.
export const getProducts = async function (
  brand = [], category = [], colour = [], size = [], min_Price, max_Price,
  stock = [], sale = "All", searchedSneaker,
  currentUserID,
) {
  const brands = Array.isArray(brand) ? brand.filter(Boolean) : [];
  const categories = Array.isArray(category) ? category.filter(Boolean) : [];
  const colours = Array.isArray(colour) ? colour.filter(Boolean) : [];
  const sizes = (Array.isArray(size) ? size : []).map(Number).filter(Number.isFinite);
  const stocks = Array.isArray(stock) ? stock.filter(Boolean) : [];
  const minimumPrice = Number(Array.isArray(min_Price) ? min_Price[0] : min_Price);
  const maximumPrice = Number(Array.isArray(max_Price) ? max_Price[0] : max_Price);
  const searchTerm = typeof searchedSneaker === "string" ? searchedSneaker.trim() : "";
  const where = {
    status: "ACTIVE",
    seller: { status: "ACTIVE" },
  };

  if (brands.length) where.product = { ...where.product, brand: { in: brands } };
  if (categories.length) where.product = { ...where.product, category: { in: categories } };
  const colorwayFilter = {};
  const inventoryFilter = {};
  if (colours.length) colorwayFilter.productColorway = { color: { in: colours } };
  if (sizes.length) {
    inventoryFilter.size = { in: sizes };
    inventoryFilter.quantity = { gt: 0 };
  }
  if (Number.isFinite(minimumPrice) || Number.isFinite(maximumPrice)) {
    where.price = {
      ...(Number.isFinite(minimumPrice) ? { gte: minimumPrice } : {}),
      ...(Number.isFinite(maximumPrice) ? { lte: maximumPrice } : {}),
    };
  }
  if (sale === "On sale") where.sale = true;
  if (sale === "Not on sale") where.sale = false;
  if (stocks.includes("In stock")) {
    inventoryFilter.quantity = { gt: 0 };
  }
  if (Object.keys(colorwayFilter).length || Object.keys(inventoryFilter).length) {
    where.colorways = { some: {
      ...colorwayFilter,
      ...(Object.keys(inventoryFilter).length ? { inventory: { some: inventoryFilter } } : {}),
    } };
  }
  if (searchTerm) {
    const numericPrice = Number(searchTerm);
    where.OR = [
      { product: { is: { name: { contains: searchTerm, mode: "insensitive" } } } },
      { product: { is: { brand: { contains: searchTerm, mode: "insensitive" } } } },
      { description: { contains: searchTerm, mode: "insensitive" } },
      { colorways: { some: { productColorway: { is: { name: { contains: searchTerm, mode: "insensitive" } } } } } },
      { colorways: { some: { productColorway: { is: { color: { contains: searchTerm, mode: "insensitive" } } } } } },
      ...(Number.isFinite(numericPrice) ? [{ price: { equals: numericPrice } }] : []),
    ];
  }

  const listings = await prisma.listing.findMany({
    where,
    include: listingRelations(currentUserID),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return aggregateListingsByProduct(listings, colours);
};

// Returns the live count of returned shoe units across non-rejected return requests.
export const getReturnedUnitsCount = async function () {
  const aggregate = await prisma.returnRequest.aggregate({
    where: {
      status: {
        not: "REJECTED",
      },
    },
    _sum: {
      quantity: true,
    },
  });

  return aggregate._sum.quantity ?? 0;
};

// Converts a listing's Decimal price and configured percentage sale into exact cents for cart and checkout calculations.
export function getListingUnitPrice(listing) {
  const baseCents = Math.round(Number(listing.price) * 100);
  if (!Number.isSafeInteger(baseCents) || baseCents < 0) throw new Error("Listing has an invalid price.");
  const now = new Date();
  const saleIsCurrent = listing.sale && (!listing.saleStartsAt || listing.saleStartsAt <= now) && (!listing.saleEndsAt || listing.saleEndsAt >= now);
  if (!saleIsCurrent) return { cents: baseCents, originalCents: baseCents, discountPercent: 0, isOnSale: false };
  if (!Number.isInteger(listing.discount) || listing.discount < 0 || listing.discount > 100) {
    throw new Error("Listing has an invalid discount.");
  }
  const discountedCents = Math.round((baseCents * (100 - listing.discount)) / 100);
  return {
    cents: discountedCents,
    originalCents: baseCents,
    discountPercent: listing.discount,
    isOnSale: listing.discount > 0 && discountedCents < baseCents,
  };
}
