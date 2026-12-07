import { prisma } from "@/app/_lib/data-service";

const SITE_URL = "https://kickflow.uk";

export const revalidate = 3600;

const publicRoutes = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/shop", changeFrequency: "daily", priority: 0.9 },
  { path: "/trending", changeFrequency: "daily", priority: 0.7 },
  { path: "/new-arrivals", changeFrequency: "daily", priority: 0.7 },
];

export default async function sitemap() {
  const entries = publicRoutes.map((route) => ({
    url: new URL(route.path, SITE_URL).toString(),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const latestProduct = await prisma.product.findFirst({
      select: { updatedAt: true },
      orderBy: { updatedAt: "desc" },
    });

    if (latestProduct?.updatedAt) {
      const shopEntry = entries.find((entry) => entry.url === `${SITE_URL}/shop`);
      shopEntry.lastModified = latestProduct.updatedAt;
    }
  } catch (error) {
    console.error("Unable to load products for sitemap:", error);
  }

  const uniqueEntries = new Map(entries.map((entry) => [entry.url, entry]));
  return [...uniqueEntries.values()];
}
