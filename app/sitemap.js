import { prisma } from "@/app/_lib/data-service";

const SITE_URL = "https://kickflow.uk";

export const revalidate = 3600;

const publicRoutes = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/shop", changeFrequency: "daily", priority: 0.9 },
  { path: "/trending", changeFrequency: "daily", priority: 0.7 },
  { path: "/new-arrivals", changeFrequency: "daily", priority: 0.7 },
];

// Builds public routes and derives shop freshness from the current seller listing records.
export default async function sitemap() {
  const entries = publicRoutes.map((route) => ({
    url: new URL(route.path, SITE_URL).toString(),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const latestListing = await prisma.listing.findFirst({
      where: { status: "ACTIVE", seller: { status: "ACTIVE" } },
      select: { updatedAt: true },
      orderBy: { updatedAt: "desc" },
    });

    if (latestListing?.updatedAt) {
      const shopEntry = entries.find((entry) => entry.url === `${SITE_URL}/shop`);
      shopEntry.lastModified = latestListing.updatedAt;
    }
  } catch (error) {
    console.error("Unable to load products for sitemap:", error);
  }

  const uniqueEntries = new Map(entries.map((entry) => [entry.url, entry]));
  return [...uniqueEntries.values()];
}
