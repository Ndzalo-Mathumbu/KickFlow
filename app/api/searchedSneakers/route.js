import { getProducts } from "@/app/_lib/data-service";
import { NextResponse } from "next/server";
import { getSafeServerSession } from "@/app/_lib/auth";

// Searches catalogue listings and marks wishlist state only for the authenticated requesting user.
export const GET = async function (request) {
  try {
    const searchedSneaker =
      request.nextUrl.searchParams.get("user-search")?.trim() ?? "";

    const session = await getSafeServerSession();
    const userID = Number(session?.user?.id);
    const product = await getProducts(
      [], [], [], [], undefined, undefined, [], "All", searchedSneaker,
      Number.isSafeInteger(userID) ? userID : undefined,
    );

    return NextResponse.json(product);
  } catch (error) {
    console.error("Failed to search sneakers:", error);
    return NextResponse.json({ error: "Failed to search sneakers" }, { status: 500 });
  }
};
