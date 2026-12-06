import { getProducts } from "@/app/_lib/data-service";

import { NextResponse } from "next/server";

export const GET = async function (request) {
  const searchedSneaker =
    request.nextUrl.searchParams.get("user-search")?.trim() ?? "";

  const product = await getProducts(
    [], [], [], [], undefined, undefined, [], "All", searchedSneaker,
  );

  return NextResponse.json(product);
};
