import { isValidMediaUrl, prisma } from "./data-service";
import { slugifySneakerName } from "./sneaker-card-utils";

export function slugifyCollectionSegment(value) {
  return (
    String(value ?? "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "collection"
  );
}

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
  if (name.includes("shox") || name.includes("air max") || name.includes("9060") || name.includes("kayano")) {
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
  return category || "Archive Silhouette";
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

function mapCatalogProduct(product) {
  const images = extractProductImagePool(product);
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category,
    modelNumber: product.modelNumber ?? null,
    subtitle: getEditorialSubtitle(product),
    imageUrl: images[0] ?? null,
    images,
    href: resolveProductHref(product),
    createdAt: product.createdAt.toISOString(),
  };
}

function pickRandomItem(items) {
  if (!items.length) return null;
  return items[Math.floor(Math.random() * items.length)];
}

async function fetchCanonicalCatalogProducts() {
  const rows = await prisma.product.findMany({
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
  });

  return rows.map(mapCatalogProduct);
}

function buildBrandGroups(products) {
  const byBrand = new Map();
  for (const product of products) {
    if (!product.brand) continue;
    if (!byBrand.has(product.brand)) byBrand.set(product.brand, []);
    byBrand.get(product.brand).push(product);
  }

  return [...byBrand.entries()]
    .map(([brand, items]) => {
      // Randomly pick a sneaker photo from this brand's DB products on every page load.
      const withImage = items.filter((item) => Boolean(item.imageUrl));
      const randomProduct = pickRandomItem(withImage) ?? items[0];
      const randomImage =
        randomProduct?.images?.length > 0
          ? randomProduct.images[0]
          : randomProduct?.imageUrl ?? null;

      return {
        brand,
        slug: slugifyCollectionSegment(brand),
        href: `/collections/${slugifyCollectionSegment(brand)}`,
        coverImage: randomImage,
        coverAlt: randomProduct ? `${brand} ${randomProduct.name}` : brand,
        productCount: items.length,
      };
    })
    .sort((left, right) => right.productCount - left.productCount || left.brand.localeCompare(right.brand));
}

function buildCategoryGroups(products) {
  const byCategory = new Map();
  for (const product of products) {
    if (!product.category) continue;
    if (!byCategory.has(product.category)) byCategory.set(product.category, []);
    byCategory.get(product.category).push(product);
  }

  const usedCovers = new Set();
  return [...byCategory.entries()]
    .map(([category, items]) => {
      const withImage = items.filter((item) => Boolean(item.imageUrl));
      const freshPool = withImage.filter((item) => !usedCovers.has(item.imageUrl));
      const picked = pickRandomItem(freshPool.length ? freshPool : withImage) ?? items[0];
      if (picked?.imageUrl) usedCovers.add(picked.imageUrl);

      return {
        category,
        slug: slugifyCollectionSegment(category),
        href: `/collections/${slugifyCollectionSegment(category)}`,
        coverImage: picked?.imageUrl ?? null,
        coverAlt: picked ? `${category} — ${picked.name}` : category,
        productCount: items.length,
      };
    })
    .sort((left, right) => right.productCount - left.productCount || left.category.localeCompare(right.category));
}

function buildFeaturedSelection(products, limit = 8) {
  const photographed = products.filter((item) => Boolean(item.imageUrl));
  const pool = photographed.length >= limit ? photographed : products;

  // Curate a balanced editorial mix across distinct brands first.
  const buckets = new Map();
  for (const item of pool) {
    if (!buckets.has(item.brand)) buckets.set(item.brand, []);
    buckets.get(item.brand).push(item);
  }

  const preferredOrder = [
    "Nike",
    "Adidas",
    "Jordan",
    "Timberland",
    "New Balance",
    "Converse",
    "ASICS",
    "Reebok",
    "Vans",
    "Palladium",
  ];
  const orderedBrands = [
    ...preferredOrder.filter((brand) => buckets.has(brand)),
    ...[...buckets.keys()].filter((brand) => !preferredOrder.includes(brand)),
  ];

  const featured = [];
  const seenIds = new Set();
  let round = 0;
  while (featured.length < limit && round < 10) {
    let addedInRound = false;
    for (const brand of orderedBrands) {
      const candidate = buckets.get(brand)?.[round];
      if (candidate && !seenIds.has(candidate.id)) {
        featured.push(candidate);
        seenIds.add(candidate.id);
        addedInRound = true;
        if (featured.length >= limit) break;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return featured;
}

// Loads all canonical Product records for /collections, with server-randomized brand cover photos.
export async function getCollectionsOverviewData() {
  const products = await fetchCanonicalCatalogProducts();
  const brandGroups = buildBrandGroups(products);
  const categoryGroups = buildCategoryGroups(products);
  const featuredProducts = buildFeaturedSelection(products, 8);

  return {
    products,
    featuredProducts,
    brandGroups,
    categoryGroups,
    categories: categoryGroups.map((group) => ({
      label: group.category,
      slug: group.slug,
      count: group.productCount,
    })),
  };
}

// Resolves a brand or category collection slug for /collections/[slug].
export async function getCollectionDetailBySlug(rawSlug) {
  const slug = slugifyCollectionSegment(rawSlug);
  const products = await fetchCanonicalCatalogProducts();
  const brandGroups = buildBrandGroups(products);
  const categoryGroups = buildCategoryGroups(products);

  const matchedBrand = brandGroups.find((group) => group.slug === slug);
  if (matchedBrand) {
    const brandProducts = products.filter(
      (product) => slugifyCollectionSegment(product.brand) === slug,
    );
    const brandCategories = [
      ...new Set(brandProducts.map((product) => product.category).filter(Boolean)),
    ].map((category) => ({
      label: category,
      slug: slugifyCollectionSegment(category),
    }));

    return {
      kind: "brand",
      slug: matchedBrand.slug,
      title: matchedBrand.brand,
      eyebrow: "/ Brand Archive",
      headline: `${matchedBrand.brand.toUpperCase()} ARCHIVE`,
      description: `A curated lookbook of ${matchedBrand.brand} silhouettes in the KickFlow archive — celebrating material craft, form, and heritage design.`,
      products: brandProducts,
      subCategories: brandCategories,
      otherBrands: brandGroups.filter((group) => group.slug !== slug).slice(0, 4),
      otherCategories: categoryGroups.slice(0, 4),
    };
  }

  const matchedCategory = categoryGroups.find((group) => group.slug === slug);
  if (matchedCategory) {
    const categoryProducts = products.filter(
      (product) => slugifyCollectionSegment(product.category) === slug,
    );
    const categoryBrands = [
      ...new Set(categoryProducts.map((product) => product.brand).filter(Boolean)),
    ].map((brand) => ({
      label: brand,
      slug: slugifyCollectionSegment(brand),
    }));

    return {
      kind: "category",
      slug: matchedCategory.slug,
      title: matchedCategory.category,
      eyebrow: "/ Category Edit",
      headline: matchedCategory.category.toUpperCase(),
      description: `Exploring defining ${matchedCategory.category.toLowerCase()} silhouettes across iconic labels — curated purely for design, proportion, and movement.`,
      products: categoryProducts,
      subCategories: categoryBrands,
      otherBrands: brandGroups.slice(0, 4),
      otherCategories: categoryGroups.filter((group) => group.slug !== slug).slice(0, 4),
    };
  }

  return null;
}
