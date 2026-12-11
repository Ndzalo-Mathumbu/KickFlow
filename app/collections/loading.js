import { Skeleton } from "../_components/UI/skeleton";

export default function CollectionsLoading() {
  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-12 overflow-x-clip pb-24 pt-2 sm:px-2 lg:pb-16">
      {/* Airy Hero Skeleton */}
      <div className="rounded-3xl border border-(--color-border)/55 bg-(--color-surface-secondary)/45 px-6 py-10 sm:px-12 sm:py-16 lg:px-20 lg:py-20">
        <Skeleton className="mb-10 h-3.5 w-48 bg-(--color-skeleton)" />

        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-16">
          <div className="space-y-5 py-2">
            <Skeleton className="h-3.5 w-32 bg-(--color-skeleton)" />
            <div className="space-y-3">
              <Skeleton className="h-11 w-4/5 bg-(--color-skeleton) sm:h-14" />
              <Skeleton className="h-11 w-3/5 bg-(--color-skeleton) sm:h-14" />
            </div>
            <div className="space-y-2.5 pt-2">
              <Skeleton className="h-4 w-full max-w-md bg-(--color-skeleton-inner)" />
              <Skeleton className="h-4 w-5/6 max-w-md bg-(--color-skeleton-inner)" />
            </div>
            <Skeleton className="mt-6 h-4 w-40 bg-(--color-skeleton)" />
          </div>

          <div className="flex items-center justify-center p-4 sm:p-8 lg:p-10">
            <Skeleton className="h-[240px] w-full max-w-[600px] rounded-3xl bg-(--color-skeleton) sm:h-[340px] lg:h-[420px]" />
          </div>
        </div>

        <div className="mt-10 flex items-center justify-end gap-4">
          <Skeleton className="h-3 w-28 bg-(--color-skeleton-inner)" />
          <div className="flex items-center gap-2">
            <Skeleton className="size-8 rounded-full bg-(--color-skeleton)" />
            <Skeleton className="size-8 rounded-full bg-(--color-skeleton)" />
          </div>
        </div>
      </div>

      {/* Category Filter Strip Skeleton */}
      <div className="flex items-center justify-center gap-6 overflow-hidden border-y border-(--color-border)/50 py-4">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Skeleton key={idx} className="h-3.5 w-20 shrink-0 bg-(--color-skeleton)" />
        ))}
      </div>

      {/* Section 1: Two Full Rows of Lookbook Skeleton Cards */}
      <div className="space-y-7">
        <Skeleton className="h-4 w-44 bg-(--color-skeleton)" />
        <div className="grid grid-cols-1 gap-x-5 gap-y-10 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="space-y-3.5">
              <Skeleton className="aspect-square w-full rounded-2xl bg-(--color-skeleton)" />
              <div className="space-y-2 px-0.5">
                <Skeleton className="h-3 w-16 bg-(--color-skeleton-inner)" />
                <Skeleton className="h-4 w-3/4 bg-(--color-skeleton)" />
                <Skeleton className="h-3 w-1/2 bg-(--color-skeleton-inner)" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Brand Row Skeleton */}
      <div className="space-y-7">
        <Skeleton className="h-4 w-36 bg-(--color-skeleton)" />
        <div className="grid grid-cols-1 gap-5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-(--color-border)/55 bg-(--color-surface-secondary)/50"
            >
              <Skeleton className="aspect-[4/3] w-full rounded-none bg-(--color-skeleton)" />
              <div className="p-4">
                <Skeleton className="h-3.5 w-24 bg-(--color-skeleton-inner)" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
