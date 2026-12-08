import { getProduct } from "../_lib/data-service"
import { notFound } from "next/navigation";

const ProductPageDetails = async function({productUrl}){
    const shoeID = String(productUrl ?? "").match(/^(\d+)(?:-|$)/)?.[1]
    const productID = Number(shoeID)
    if (!Number.isSafeInteger(productID) || productID <= 0) notFound()
    const product= await getProduct(productID)
    console.log(product)
return(<p>hello world {product.name}</p>)
}

export default ProductPageDetails
