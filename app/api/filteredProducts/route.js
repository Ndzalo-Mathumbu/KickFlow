import { getProducts } from "@/app/_lib/data-service";
import { NextResponse } from "next/server";
import { getSafeServerSession } from "@/app/_lib/auth";

// Applies request filters while enriching results only with the requesting user's private wishlist state.
export const GET = async function (request) {
  try {
    const urlParameters = function (value) {
      return request.nextUrl.searchParams.getAll(value);
    };
    const urlParameter = function (value) {
      return request.nextUrl.searchParams.get(value);
    };

    const brand = urlParameters(`brand`);
    const category = urlParameters(`category`);
    const colour = urlParameters(`colour`);
    const size = urlParameters(`size`);
    const min_Price = urlParameters(`min_price`);
    const max_Price = urlParameters(`max_price`);
    const stock = urlParameters(`stock`);
    const sale = urlParameter(`sale`);
    const searchedSneaker = urlParameter(`search`);
    const session = await getSafeServerSession();
    const userID = Number(session?.user?.id);

    const products = await getProducts(
      brand,
      category,
      colour,
      size,
      min_Price,
      max_Price,
      stock,
      sale,
      searchedSneaker,
      Number.isSafeInteger(userID) ? userID : undefined,
    );

    return NextResponse.json(products);
  } catch (error) {
    console.error("Failed to load filtered products:", error);
    return NextResponse.json({ error: "Failed to load filtered products" }, { status: 500 });
  }
};
