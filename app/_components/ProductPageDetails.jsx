import { notFound } from "next/navigation";
import { getProductDetail, getProducts } from "../_lib/data-service";
import { getSafeServerSession } from "../_lib/auth";
import ProductDetailClient from "./ProductDetailClient";

function serializeRelatedProduct(item) {
  return {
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
  };
}

// Loads the canonical catalogue product with all active cross-seller listings, colorways, media, and verified reviews.
const ProductPageDetails = async function ({
  productUrl,
  initialColorwayParam,
  initialListingParam,
}) {
  const shoeID = String(productUrl ?? "").match(/^(\d+)(?:-|$)/)?.[1];
  const numericId = Number(shoeID);
  if (!Number.isSafeInteger(numericId) || numericId <= 0) notFound();

  const session = await getSafeServerSession();
  const userID = Number(session?.user?.id);
  const currentUserID = Number.isSafeInteger(userID) ? userID : undefined;

  const detail = await getProductDetail(numericId, currentUserID);
  if (!detail) notFound();

  let selectedColorwayId = detail.initialColorwayId;
  let selectedListingId = detail.initialListingId;

  const requestedColorwayId = Number(initialColorwayParam);
  const requestedListingId = Number(initialListingParam);

  if (Number.isSafeInteger(requestedColorwayId)) {
    const matchedGroup = detail.colorwayGroups.find(
      (group) => group.productColorwayId === requestedColorwayId,
    );
    if (matchedGroup) {
      selectedColorwayId = matchedGroup.productColorwayId;
      const matchingOffer = Number.isSafeInteger(requestedListingId)
        ? matchedGroup.offers.find((offer) => offer.listingId === requestedListingId)
        : matchedGroup.offers.find((offer) => offer.listingId === selectedListingId);
      selectedListingId = matchingOffer?.listingId ?? matchedGroup.offers[0].listingId;
    }
  } else if (Number.isSafeInteger(requestedListingId)) {
    const matchedGroup = detail.colorwayGroups.find((group) =>
      group.offers.some((offer) => offer.listingId === requestedListingId),
    );
    if (matchedGroup) {
      selectedColorwayId = matchedGroup.productColorwayId;
      selectedListingId = requestedListingId;
    }
  }

  const allCatalogProducts = await getProducts(
    [],
    [],
    [],
    [],
    undefined,
    undefined,
    [],
    "All",
    undefined,
    currentUserID,
  );

  const otherProducts = allCatalogProducts.filter(
    (related) => related.productId !== detail.product.id,
  );
  const matchingStyleOrBrand = otherProducts.filter(
    (related) =>
      related.category === detail.product.category || related.brand === detail.product.brand,
  );
  const relatedProducts = (
    matchingStyleOrBrand.length >= 4
      ? matchingStyleOrBrand
      : [
          ...matchingStyleOrBrand,
          ...otherProducts.filter((item) => !matchingStyleOrBrand.includes(item)),
        ]
  )
    .slice(0, 4)
    .map(serializeRelatedProduct);

  return (
    <ProductDetailClient
      productDetail={{
        ...detail,
        initialColorwayId: selectedColorwayId,
        initialListingId: selectedListingId,
      }}
      relatedProducts={relatedProducts}
    />
  );
};

export default ProductPageDetails;
