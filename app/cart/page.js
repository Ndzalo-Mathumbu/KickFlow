import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { getSafeServerSession } from "../_lib/auth";
import { getAllCartitems } from "../_lib/data-service";
import { formatZarPrice } from "../_lib/sneaker-card-utils";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Cart",
  description: "Review the sneakers in your KickFlow cart.",
};

export default async function CartPage() {
  const session = await getSafeServerSession();
  const userID = Number(session?.user?.id);
  let items = [];

  if (Number.isInteger(userID)) {
    try {
      items = await getAllCartitems(userID);
    } catch (error) {
      console.error("Failed to load cart items:", error);
    }
  }

  const subtotal = items.reduce(
    (sum, item) => sum + ((item.unitPrice?.cents ?? 0) * item.quantity) / 100,
    0,
  );

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-8 pb-24">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-(--color-text-primary) sm:text-3xl">
            Your Cart
          </h1>
          <p className="mt-1 text-sm text-(--color-text-muted)">
            {items.length > 0
              ? `${items.reduce((sum, item) => sum + item.quantity, 0)} item(s) ready for checkout`
              : "Items you add to your cart will appear here."}
          </p>
        </div>
        <Link
          href="/shop"
          className="inline-flex h-10 items-center justify-center rounded-full border border-(--color-border) bg-(--color-surface-secondary) px-4 text-sm font-medium text-(--color-text-primary) transition hover:bg-(--color-surface-hover)"
        >
          Continue Shopping
        </Link>
      </div>

      {!Number.isInteger(userID) ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-(--color-border) bg-(--color-surface-secondary) px-6 py-16 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-(--color-brand-subtle) text-(--color-brand-hover)">
            <ShoppingBag className="size-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-(--color-text-primary)">
            Sign in to view your cart
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-(--color-text-muted)">
            Sign in to sync your saved pairs across devices or keep exploring the KickFlow shop.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/sign-in"
              className="inline-flex h-10 items-center justify-center rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white transition hover:bg-(--color-brand-hover)"
            >
              Sign In
            </Link>
            <Link
              href="/shop"
              className="inline-flex h-10 items-center justify-center rounded-full border border-(--color-border) px-6 text-sm font-medium text-(--color-text-secondary) transition hover:bg-(--color-surface-hover) hover:text-(--color-text-primary)"
            >
              Explore Shop
            </Link>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-(--color-border) bg-(--color-surface-secondary) px-6 py-16 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-(--color-brand-subtle) text-(--color-brand-hover)">
            <ShoppingBag className="size-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-(--color-text-primary)">
            Your cart is empty
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-(--color-text-muted)">
            Discover sneakers from independent sellers and add your size to get started.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white transition hover:bg-(--color-brand-hover)"
          >
            Shop Sneakers
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="divide-y divide-(--color-border) overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-surface-secondary)">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase text-(--color-text-muted)">
                    {item.product?.brand}
                  </p>
                  <p className="truncate text-base font-semibold text-(--color-text-primary)">
                    {item.product?.name}
                  </p>
                  <p className="mt-0.5 text-xs text-(--color-text-muted)">
                    {item.colorway?.name} · UK{Number(item.inventory?.size)} · Qty {item.quantity}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums text-(--color-text-primary)">
                  {formatZarPrice(((item.unitPrice?.cents ?? 0) * item.quantity) / 100)}
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-(--color-border) bg-(--color-surface-secondary) p-5">
            <span className="text-sm font-medium text-(--color-text-secondary)">Subtotal</span>
            <span className="text-lg font-bold tabular-nums text-(--color-text-primary)">
              {formatZarPrice(subtotal)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
