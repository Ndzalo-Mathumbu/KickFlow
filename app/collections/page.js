import Link from "next/link";
import { ArrowRight } from "lucide-react";

export const metadata = {
  title: "Collections",
  description: "Explore curated sneaker collections on KickFlow.",
};

const COLLECTIONS = [
  {
    title: "On Sale",
    description: "Limited-time drops and markdowns from verified independent sellers.",
    href: "/shop?sale=On+sale",
  },
  {
    title: "Lifestyle Classics",
    description: "Everyday icons and timeless low-top silhouettes.",
    href: "/shop?category=Lifestyle",
  },
  {
    title: "Basketball & Retro",
    description: "Court-born legends, high-tops, and archival retros.",
    href: "/shop?category=Basketball",
  },
  {
    title: "Running & Performance",
    description: "Cushioned runners engineered for all-day comfort.",
    href: "/shop?category=Running",
  },
  {
    title: "Nike",
    description: "Air Max, Dunks, Shox, and signature Swoosh releases.",
    href: "/shop?brand=Nike",
  },
  {
    title: "Adidas",
    description: "Three-stripe staples, terrace classics, and modern silhouettes.",
    href: "/shop?brand=Adidas",
  },
];

export default function CollectionsPage() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 py-8 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-(--color-text-primary) sm:text-3xl">
            Collections
          </h1>
          <p className="mt-1 text-sm text-(--color-text-muted)">
            Browse curated sneaker edits across brands, silhouettes, and seasonal deals.
          </p>
        </div>
        <Link
          href="/shop"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-(--color-brand) px-5 text-sm font-semibold text-white transition hover:bg-(--color-brand-hover)"
        >
          View All Sneakers
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {COLLECTIONS.map((collection) => (
          <Link
            key={collection.title}
            href={collection.href}
            className="group flex flex-col justify-between rounded-2xl border border-(--color-border) bg-(--color-surface-secondary) p-6 transition hover:-translate-y-0.5 hover:border-(--color-brand-hover)"
          >
            <div>
              <h2 className="text-lg font-semibold text-(--color-text-primary)">
                {collection.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-(--color-text-muted)">
                {collection.description}
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-(--color-brand-hover)">
              Explore
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
