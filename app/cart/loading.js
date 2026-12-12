import { Skeleton } from "../_components/UI/skeleton";

// Renders a dark-glass loading skeleton matching KickFlow's two-column desktop / single-column mobile Cart layout.
export default function CartLoading() {
  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-10 pb-24 pt-8 sm:px-2 sm:pt-10 lg:pb-16 lg:pt-12">
      <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,1.42fr)_minmax(340px,0.92fr)] lg:gap-10">
        {/* Left Column Skeleton */}
        <div className="flex flex-col gap-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2.5">
              <Skeleton className="h-8 w-44 bg-(--color-skeleton)" />
              <Skeleton className="h-4 w-64 bg-(--color-skeleton-inner)" />
              <div className="flex gap-2 pt-1">
                <Skeleton className="h-7 w-28 rounded-full bg-(--color-skeleton-inner)" />
                <Skeleton className="h-7 w-40 rounded-full bg-(--color-skeleton-inner)" />
              </div>
            </div>
            <Skeleton className="hidden h-9 w-36 rounded-full bg-(--color-skeleton) sm:block" />
          </div>

          {/* Delivery Location Pill Skeleton */}
          <Skeleton className="h-16 w-full rounded-2xl bg-(--color-skeleton)" />

          {/* Seller Group Skeleton */}
          <div className="space-y-4 rounded-3xl border border-(--color-border)/45 bg-(--color-surface-secondary)/35 p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-(--color-border)/35 pb-3">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-8 rounded-full bg-(--color-skeleton)" />
                <div className="space-y-1.5">
                  <Skeleton className="h-2.5 w-14 bg-(--color-skeleton-inner)" />
                  <Skeleton className="h-4 w-32 bg-(--color-skeleton)" />
                </div>
              </div>
              <Skeleton className="h-5 w-20 bg-(--color-skeleton)" />
            </div>

            {Array.from({ length: 2 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center gap-4 rounded-2xl border border-(--color-border)/35 bg-(--color-background)/40 p-4"
              >
                <Skeleton className="size-24 shrink-0 rounded-xl bg-(--color-skeleton)" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-16 bg-(--color-skeleton-inner)" />
                  <Skeleton className="h-4 w-3/4 bg-(--color-skeleton)" />
                  <Skeleton className="h-3 w-1/2 bg-(--color-skeleton-inner)" />
                  <Skeleton className="mt-2 h-8 w-24 rounded-full bg-(--color-skeleton)" />
                </div>
                <div className="flex flex-col items-end gap-6">
                  <Skeleton className="h-5 w-20 bg-(--color-skeleton)" />
                  <div className="flex gap-1.5">
                    <Skeleton className="size-8 rounded-full bg-(--color-skeleton-inner)" />
                    <Skeleton className="size-8 rounded-full bg-(--color-skeleton-inner)" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Promo Code Skeleton */}
          <Skeleton className="h-32 w-full rounded-3xl bg-(--color-skeleton)" />
        </div>

        {/* Right Sticky Summary Skeleton */}
        <div className="space-y-5 rounded-3xl border border-(--color-border)/45 bg-(--color-surface-secondary)/35 p-6">
          <Skeleton className="h-4 w-32 bg-(--color-skeleton)" />
          <div className="space-y-3 border-y border-(--color-border)/35 py-4">
            <Skeleton className="h-4 w-full bg-(--color-skeleton-inner)" />
            <Skeleton className="h-4 w-full bg-(--color-skeleton-inner)" />
            <Skeleton className="h-4 w-full bg-(--color-skeleton-inner)" />
            <Skeleton className="h-6 w-full bg-(--color-skeleton)" />
          </div>
          <Skeleton className="h-36 w-full rounded-2xl bg-(--color-skeleton-inner)" />
          <Skeleton className="h-12 w-full rounded-full bg-(--color-skeleton)" />
        </div>
      </div>
    </div>
  );
}
