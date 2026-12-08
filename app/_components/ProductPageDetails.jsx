import { notFound } from "next/navigation";
import { prisma } from "../_lib/data-service";
import ProductDetailClient from "./ProductDetailClient";

const ProductPageDetails = async function ({ productUrl }) {
  const shoeID = String(productUrl ?? "").match(/^(\d+)(?:-|$)/)?.[1];
  const productID = Number(shoeID);
  if (!Number.isSafeInteger(productID) || productID <= 0) notFound();

  const product = await prisma.product.findUnique({
    where: { id: productID },
  });
  if (!product) notFound();

  const relatedProducts = await prisma.product.findMany({
    where: {
      id: { not: product.id },
      OR: [{ category: product.category }, { brand: product.brand }],
    },
    orderBy: [{ rate: "desc" }, { updatedAt: "desc" }],
    take: 8,
  });

  return (
    <ProductDetailClient
      product={{
        ...product,
        createdAt: product.createdAt.toISOString(),
        isNewArrival: Date.now() - product.createdAt.getTime() < 1000 * 60 * 60 * 24 * 30,
        videoUrl: product.videoUrl ?? null,
      }}
      relatedProducts={relatedProducts.map((related) => ({
        ...related,
        createdAt: related.createdAt.toISOString(),
      }))}
    />
  );
};

export default ProductPageDetails;
