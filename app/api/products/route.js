import { getProducts } from "@/app/_lib/data-service";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/_lib/auth";

// Returns public listings with only the current user's wishlist state included when authenticated.
export const GET = async function () {
  const session = await getServerSession(authOptions);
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
};
