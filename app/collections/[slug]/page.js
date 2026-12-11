import { notFound } from "next/navigation";
import CollectionsHero from "@/app/_components/CollectionsHero";
import CollectionDetailLookbook from "@/app/_components/CollectionDetailLookbook";
import { getCollectionDetailBySlug } from "@/app/_lib/collections-data";

export const dynamic = "force-dynamic";

function resolvePreferredHeroSlide(slug) {
  if (slug === "jordan" || slug === "basketball") return "jordan";
  if (slug === "adidas" || slug === "football-boots") return "adidas";
  if (slug === "timberland" || slug === "boots" || slug === "running") return "luka";
  return "nike";
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const collection = await getCollectionDetailBySlug(slug);
    if (!collection) {
      return { title: "Collection Not Found" };
    }
    return {
      title: `${collection.title} Collection`,
      description: collection.description,
    };
  } catch {
    return { title: "Collection" };
  }
}

export default async function CollectionDetailPage({ params }) {
  const { slug } = await params;
  const collection = await getCollectionDetailBySlug(slug);
  if (!collection) notFound();

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-10 overflow-x-clip pb-24 pt-2 sm:px-2 lg:pb-16">
      <CollectionsHero
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Collections", href: "/collections" },
          { label: collection.title },
        ]}
        eyebrow={collection.eyebrow}
        headline={collection.headline}
        description={collection.description}
        ctaLabel="EXPLORE COLLECTION"
        preferredSlideKey={resolvePreferredHeroSlide(collection.slug)}
      />

      <CollectionDetailLookbook collection={collection} />
    </div>
  );
}
