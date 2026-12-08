import ProductPageDetails from "@/app/_components/ProductPageDetails";

export default async function ProductDetailPage({ params }) {
  
  const { slug } = await params;

  return( <ProductPageDetails productUrl={slug}/>)
}
