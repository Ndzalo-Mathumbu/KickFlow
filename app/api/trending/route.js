import { NextResponse } from "next/server";
import { getTrendingPageData } from "@/app/_lib/trending-data";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = Number(searchParams.get("limit"));
    const limit =
      Number.isSafeInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 24 ? rawLimit : 8;

    const data = await getTrendingPageData({ limit });
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Failed to load trending rankings:", error);
    return NextResponse.json(
      { error: "Unable to load trending rankings right now." },
      { status: 500 },
    );
  }
}
