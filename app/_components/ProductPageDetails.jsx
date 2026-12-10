import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { getProduct, getProducts } from "../_lib/data-service";
import { authOptions } from "../_lib/auth";
import ProductDetailClient from "./ProductDetailClient";

// Loads one active seller listing plus public related listings, using normalized listing and catalogue relations instead of removed Product inventory fields.
const ProductPageDetails = async function ({ productUrl }) {
  const shoeID = String(productUrl ?? "").match(/^(\d+)(?:-|$)/)?.[1];
  const productID = Number(shoeID);
  if (!Number.isSafeInteger(productID) || productID <= 0) notFound();
  const session = await getServerSession(authOptions);
  const userID = Number(session?.user?.id);
  const currentUserID = Number.isSafeInteger(userID) ? userID : undefined;

  const product = await getProduct(productID, currentUserID);
  if (!product) notFound();

  const relatedProducts = (await getProducts([], [], [], [], undefined, undefined, [], "All", undefined, currentUserID))
    .filter((related) => related.id !== product.id && (related.category === product.category || related.brand === product.brand))
    .slice(0, 8);

  return (
    <ProductDetailClient
      product={{
        ...product,
        createdAt: product.createdAt.toISOString(),
        isNewArrival: product.isNewArrival,
      }}
      relatedProducts={relatedProducts.map((related) => ({
        ...related,
        createdAt: related.createdAt.toISOString(),
      }))}
    />
  );
};

export default ProductPageDetails;
