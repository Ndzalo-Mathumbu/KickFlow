import CollectionsHero from "../_components/CollectionsHero";
import CollectionsLookbook from "../_components/CollectionsLookbook";
import { getCollectionsOverviewData } from "../_lib/collections-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Collections",
  description:
    "Explore KickFlow's curated sneaker archive across iconic labels, heritage silhouettes, and defining categories.",
};

export default async function CollectionsPage() {
  let overview = {
    products: [],
    featuredProducts: [],
    brandGroups: [],
    categoryGroups: [],
    categories: [],
  };

  try {
    overview = await getCollectionsOverviewData();
  } catch (error) {
    console.error("Failed to load collections overview:", error);
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-10 overflow-x-clip pb-24 pt-2 sm:px-2 lg:pb-16">
      <CollectionsHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Collections", href: "/collections" },
          { label: "The Sneaker Room" },
        ]}
        eyebrow="/ The Collection"
        headline="THE SNEAKER ROOM"
        description="Every silhouette. Every era. Step inside KickFlow's curated catalogue."
        ctaLabel="EXPLORE COLLECTION"
        preferredSlideKey="nike"
      />

      <CollectionsLookbook
        products={overview.products}
        featuredProducts={overview.featuredProducts}
        brandGroups={overview.brandGroups}
        categoryGroups={overview.categoryGroups}
        categories={overview.categories}
      />
    </div>
  );
}
