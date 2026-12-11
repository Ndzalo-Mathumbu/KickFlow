import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis;

function createPrismaClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.__kickflowPrisma ?? createPrismaClient();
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

// Converts a listing and its related catalogue, colorway, stock, media, and review records into the stable card shape consumed by the existing shop UI.
function mapListingForMarketplace(listing) {
  const colorways = listing.colorways.map((listingColorway) => ({
    id: listingColorway.id,
    productColorwayId: listingColorway.productColorwayId,
    name: listingColorway.productColorway.name,
    color: listingColorway.productColorway.color,
    colorHex: listingColorway.productColorway.colorHex,
    inventory: listingColorway.inventory.map((inventory) => ({
      id: inventory.id,
      size: Number(inventory.size),
      quantity: inventory.quantity,
    })),
    images: listingColorway.images,
  }));
  const primaryColorway = colorways.find((colorway) =>
    colorway.inventory.some((inventory) => inventory.quantity > 0),
  ) ?? colorways[0];
  const inventoryOptions = colorways.flatMap((colorway) =>
    colorway.inventory.map((inventory) => ({
      inventoryId: inventory.id,
      listingColorwayId: colorway.id,
      size: inventory.size,
      quantity: inventory.quantity,
      colorwayName: colorway.name,
      color: colorway.color,
      colorHex: colorway.colorHex,
    })),
  );
  const imageRecords = [
    ...colorways.flatMap((colorway) => colorway.images),
    ...listing.additionalImages,
  ].sort((left, right) => {
    const mainOrder = (left.type === "MAIN" ? 0 : 1) - (right.type === "MAIN" ? 0 : 1);
    return mainOrder || left.sortOrder - right.sortOrder;
  });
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
    color: primaryColorway?.color ?? primaryColorway?.name ?? "",
    colorways,
    inventoryOptions,
    price: Number(listing.price),
    sale: listing.sale,
    discount: listing.discount,
    saleStartsAt: listing.saleStartsAt,
    saleEndsAt: listing.saleEndsAt,
    rate,
    stock: quantity > 0 ? "In stock" : "Sold out",
    numRemaining: quantity,
    size: [...new Set(inventoryOptions.map((inventory) => inventory.size))],
    image,
    videoUrl: listing.video?.url ?? null,
    wishlist: Boolean(listing.product.wishlistItems?.length),
    createdAt: listing.createdAt,
    updatedAt: listing.updatedAt,
    isNewArrival: Date.now() - listing.createdAt.getTime() < 1000 * 60 * 60 * 24 * 30,
  };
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

// Retrieves each cart item through Inventory → ListingColorway → Listing and its catalogue and seller records.
export const getAllCartitems = async function (userID) {
  const cart = await getCart(userID);
  if (!cart) return [];

  const items = await prisma.cartItems.findMany({
    where: { cartID: cart.id },
    include: {
      inventory: {
        include: {
          listingColorway: {
            include: {
              productColorway: true,
              listing: {
                include: {
                  product: true,
                  seller: { select: { id: true, storeName: true, status: true } },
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
    return {
      ...item,
      listingId: listing.id,
      inventoryId: item.inventoryId,
      product: listing.product,
      listing,
      seller: listing.seller,
      colorway: listingColorway.productColorway,
      inventory: item.inventory,
      unitPrice: getListingUnitPrice(listing),
    };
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
  return listings.map(mapListingForMarketplace);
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
function getListingUnitPrice(listing) {
  const baseCents = Math.round(Number(listing.price) * 100);
  if (!Number.isSafeInteger(baseCents) || baseCents < 0) throw new Error("Listing has an invalid price.");
  const now = new Date();
  const saleIsCurrent = listing.sale && (!listing.saleStartsAt || listing.saleStartsAt <= now) && (!listing.saleEndsAt || listing.saleEndsAt >= now);
  if (!saleIsCurrent) return { cents: baseCents, originalCents: baseCents };
  if (!Number.isInteger(listing.discount) || listing.discount < 0 || listing.discount > 100) {
    throw new Error("Listing has an invalid discount.");
  }
  return {
    cents: Math.round(baseCents * (100 - listing.discount) / 100),
    originalCents: baseCents,
  };
}
