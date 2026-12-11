import { getProducts } from "@/app/_lib/data-service";
import { NextResponse } from "next/server";
import { getSafeServerSession } from "@/app/_lib/auth";

// Returns public listings with only the current user's wishlist state included when authenticated.
export const GET = async function () {
  try {
    const session = await getSafeServerSession();
    const userID = Number(session?.user?.id);
    const products = await getProducts(
      [],
      [],
      [],
      [],
      undefined,
      undefined,
      [],
      "All",
      undefined,
      Number.isSafeInteger(userID) ? userID : undefined,
    );

    return NextResponse.json(products);
  } catch (error) {
    console.error("Failed to load products:", error);
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
};
