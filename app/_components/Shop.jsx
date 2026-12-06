"use client";

/* import {

  addToCart,
  createUser,
  createUsers,
  deleteUser,
  updateUser,
  updateUsers,
  createProduct,
  createProducts,
  deleteProducts,
  createCart,
  createCartItems,
  deleteCartItems,
  createAddress,
  checkout,
  selectAddress,
  deleteOrderItem,
  deleteOrderItems,
} from "../_lib/actions";

const Shop = async function () {
  return (
    <form action={deleteUser}>
      <input type="hidden" name="productID" value="18" />
      <input type="radio" name="preferedAddress" value="61" />
      <input type="radio" name="preferedAddress" value="62" />

      <label htmlFor="country">Country</label>
      <input
        type="text"
        id="country"
        name="country"
        placeholder="Enter your country"
      />
      <label htmlFor="city">city</label>
      <input type="text" id="city" name="city" placeholder="Enter your city" />
      <label htmlFor="street">street</label>
      <input
        type="text"
        id="street"
        name="street"
        placeholder="Enter your street"
      />
      <label htmlFor="postalCode">postalCode</label>
      <input
        type="number"
        id="postalCode"
        name="postalCode"
        placeholder="Enter your postalCode"
      />

      <p>KickFlow</p>
      <button>change</button>
    </form>
  );
};

export default Shop;
 */

import { ArrowDownUp, TrendingDown, TrendingUp } from "lucide-react";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./UI/dropdown-menu";
import { Skeleton } from "./UI/skeleton";
import SneakerCard from "./SneakerCard";
import { useShopStore } from "../_lib/Stores/shop-store";
import { getSneakerPricing } from "../_lib/sneaker-card-utils";
import { useSearchParams } from "next/navigation";

const Shop = function () {
  const search = useSearchParams();
  const [activeSort, setActiveSort] = useState("featured");

  const numFilters =
    search.getAll(`brand`).length +
    search.getAll(`colour`).length +
    search.getAll(`category`).length +
    search.getAll(`size`).length +
    search.getAll(`price`).length +
    search.getAll(`stock`).length +
    search.getAll(`sale`).length +
    search.getAll(`min_price`).length +
    search.getAll(`max_price`).length;

  const filteredSneakers = useShopStore((state) => state.sneakers);
  const isLoading = useShopStore((state) => state.isLoading);
  const setSneakers = useShopStore((state) => state.setSneakers);

  const getEffectivePrice = (item) => getSneakerPricing(item).discountedPrice;

  const handleFeatured = function () {
    setActiveSort("featured");
    setSneakers([...filteredSneakers].sort((a, b) => Number(a.id) - Number(b.id)));
  };

  const handleNewest = function () {
    setActiveSort("newest");
    setSneakers(
      [...filteredSneakers].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    );
  };

  const handleMostPopular = function () {
    setActiveSort("popular");
    setSneakers(
      [...filteredSneakers].sort((a, b) => Number(b.rate || 0) - Number(a.rate || 0)),
    );
  };

  const handleLowToHighPrice = function () {
    setActiveSort("price-asc");
    setSneakers(
      [...filteredSneakers].sort(
        (a, b) => getEffectivePrice(a) - getEffectivePrice(b),
      ),
    );
  };

  const handleHighToLowPrice = function () {
    setActiveSort("price-desc");
    setSneakers(
      [...filteredSneakers].sort(
        (a, b) => getEffectivePrice(b) - getEffectivePrice(a),
      ),
    );
  };

  const handleBiggestDiscount = function () {
    setActiveSort("discount");
    setSneakers(
      [...filteredSneakers].sort(
        (a, b) => Number(b.discount || 0) - Number(a.discount || 0),
      ),
    );
  };

  const handleBookmarkToggle = function (nextWishlist, sneakerID) {
    setSneakers(
      filteredSneakers.map((item) =>
        item.id === sneakerID ? { ...item, wishlist: nextWishlist } : item,
      ),
    );
  };

  const sortButtonClass = (key) =>
    `shrink-0 px-3 py-2 text-xs sm:text-sm whitespace-nowrap transition-colors duration-150 hover:bg-(--color-surface-hover) cursor-pointer ${
      activeSort === key
        ? "bg-(--color-surface-card) text-(--color-text-primary) font-medium"
        : "text-(--color-text-secondary)"
    }`;

  return (
    <section className="mt-4 sm:mt-6 pb-10">
      <div className="sticky top-4 z-30 isolate flex w-full min-w-0 flex-wrap items-center justify-between gap-3 bg-(--color-background) before:pointer-events-none before:absolute before:-inset-x-5 before:-top-5 before:-bottom-1 before:-z-10 before:bg-(--color-background) before:backdrop-blur-md md:top-6 md:before:-top-[45px]">
        <div className="bg-(--color-surface-secondaryTwo)/45 border-[1.8px] border-(--color-border) px-4 py-2 rounded-md flex items-center justify-center text-sm text-(--color-text-secondary)">
          <p className="flex items-center gap-1.5">
            Filters Applied:{" "}
            <span className="font-semibold text-(--color-text-primary)">
              {numFilters}
            </span>
          </p>
        </div>

        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
          <div className="bg-(--color-surface-secondaryTwo)/45 border-[1.8px] border-(--color-border) px-3.5 py-2 rounded-md flex items-center justify-center text-sm text-(--color-text-secondary)">
            <p className="flex items-center gap-2 whitespace-nowrap">
              Sort By <ArrowDownUp className="size-4" />
            </p>
          </div>

          <div className="min-w-0 max-w-full bg-(--color-surface-secondaryTwo)/45 border-[1.8px] border-(--color-border) rounded-md flex flex-wrap items-center divide-x divide-(--color-border) overflow-hidden">
            <button
              type="button"
              onClick={handleFeatured}
              className={sortButtonClass("featured")}
            >
              Featured
            </button>
            <button
              type="button"
              onClick={handleNewest}
              className={sortButtonClass("newest")}
            >
              Newest
            </button>
            <button
              type="button"
              onClick={handleMostPopular}
              className={sortButtonClass("popular")}
            >
              Most Popular
            </button>
            <div className={sortButtonClass(activeSort.startsWith("price") ? activeSort : "")}>
              <DropdownMenu>
                <DropdownMenuTrigger
                  openOnHover
                  closeDelay={200}
                  className="cursor-pointer outline-none"
                >
                  Price
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="center"
                  className="rounded-sm border border-border bg-popover text-popover-foreground mt-2"
                >
                  <DropdownMenuItem
                    onClick={handleLowToHighPrice}
                    className="hover:rounded-sm hover:scale-105 transition-transform duration-200 cursor-pointer"
                  >
                    <TrendingUp color="var(--color-brand)" />
                    Low &rarr; High
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={handleHighToLowPrice}
                    className="hover:rounded-none hover:scale-105 transition-transform duration-200 cursor-pointer"
                  >
                    <TrendingDown color="var(--color-brand)" />
                    High &larr; Low
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <button
              type="button"
              onClick={handleBiggestDiscount}
              className={sortButtonClass("discount")}
            >
              Biggest Discount
            </button>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {isLoading ? (
        <div className="@container relative z-10 mt-8">
          <div className="grid grid-cols-1 gap-5 @lg:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col overflow-hidden rounded-xl border border-(--color-border) bg-(--color-surface-secondary)"
              >
                <Skeleton className="aspect-[4/3] w-full rounded-none bg-(--color-skeleton)" />
                <div className="flex flex-col gap-3 p-4 sm:p-5">
                  <Skeleton className="h-3 w-20 bg-(--color-skeleton-inner)" />
                  <Skeleton className="h-5 w-4/5 bg-(--color-skeleton-inner)" />
                  <Skeleton className="h-4 w-full bg-(--color-skeleton-inner)" />
                  <div className="mt-2 flex items-center justify-between pt-2">
                    <Skeleton className="h-6 w-24 bg-(--color-skeleton-inner)" />
                    <Skeleton className="h-5 w-12 bg-(--color-skeleton-inner)" />
                  </div>
                  <Skeleton className="h-10 w-full rounded-lg bg-(--color-skeleton-inner)" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : filteredSneakers.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-xl border border-(--color-border) bg-(--color-surface-secondary) px-6 py-16 text-center">
          <p className="text-lg font-semibold text-(--color-text-primary)">
            No sneakers found
          </p>
          <p className="mt-1.5 max-w-md text-sm text-(--color-text-muted)">
            Try adjusting or clearing your active sidebar filters to explore the full KickFlow collection.
          </p>
        </div>
      ) : (
        <div className="@container relative z-10 mt-8">
          <div className="grid grid-cols-1 gap-5 @lg:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
            {filteredSneakers.map((sneaker, index) => (
              <SneakerCard
                key={sneaker.id}
                sneaker={sneaker}
                priority={index < 4}
                onBookmarkToggle={handleBookmarkToggle}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default Shop;
