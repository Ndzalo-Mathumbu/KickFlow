import ProductPageDetails from "@/app/_components/ProductPageDetails";

export default async function ProductDetailPage({ params, searchParams }) {
  const { slug } = await params;
  const resolvedSearchParams = (await searchParams) ?? {};
  const colorwayParam = Array.isArray(resolvedSearchParams.colorway)
    ? resolvedSearchParams.colorway[0]
    : resolvedSearchParams.colorway;
  const listingParam = Array.isArray(resolvedSearchParams.listing)
    ? resolvedSearchParams.listing[0]
    : resolvedSearchParams.listing;

  return (
    <ProductPageDetails
      productUrl={slug}
      initialColorwayParam={colorwayParam}
      initialListingParam={listingParam}
    />
  );
}
