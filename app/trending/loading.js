import { Skeleton } from "../_components/UI/skeleton";

export default function TrendingLoading() {
  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-10 overflow-x-clip pb-24 pt-2 sm:px-2 lg:pb-16">
      {/* Compact Short-Height Hero Skeleton */}
      <div className="my-4 rounded-3xl border border-(--color-border)/55 bg-(--color-surface-secondary)/45 px-5 py-6 sm:my-6 sm:px-9 sm:py-7 lg:my-8 lg:px-14 lg:py-8">
        <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-3.5">
            <Skeleton className="h-3 w-28 bg-(--color-skeleton-inner)" />
            <Skeleton className="h-3 w-32 bg-(--color-skeleton)" />
            <Skeleton className="h-9 w-3/4 bg-(--color-skeleton) sm:h-11" />
            <div className="space-y-2 pt-1">
              <Skeleton className="h-3.5 w-full max-w-md bg-(--color-skeleton-inner)" />
              <Skeleton className="h-3.5 w-4/5 max-w-sm bg-(--color-skeleton-inner)" />
            </div>
            <div className="flex items-center gap-4 pt-2">
              <Skeleton className="h-4 w-32 bg-(--color-skeleton)" />
              <Skeleton className="h-7 w-24 rounded-full bg-(--color-skeleton-inner)" />
            </div>
          </div>

          <div className="flex items-center justify-center py-2">
            <Skeleton className="h-[180px] w-full max-w-[380px] rounded-3xl bg-(--color-skeleton) sm:h-[205px]" />
          </div>
        </div>
      </div>

      {/* Editorial Tab Strip Skeleton */}
      <div className="flex items-center justify-center gap-6 overflow-hidden border-y border-(--color-border)/50 py-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className="h-3.5 w-24 shrink-0 bg-(--color-skeleton)" />
        ))}
      </div>

      {/* Chart Sections Skeleton */}
      {Array.from({ length: 3 }).map((_, sectionIdx) => (
        <div key={sectionIdx} className="space-y-6">
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-4 w-44 bg-(--color-skeleton)" />
              <Skeleton className="h-3 w-72 max-w-[80vw] bg-(--color-skeleton-inner)" />
            </div>
            <Skeleton className="h-6 w-24 rounded-full bg-(--color-skeleton-inner)" />
          </div>

          <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((__, cardIdx) => (
              <div key={cardIdx} className="space-y-3.5">
                <Skeleton className="aspect-square w-full rounded-2xl bg-(--color-skeleton)" />
                <div className="space-y-2 px-0.5">
                  <Skeleton className="h-3 w-16 bg-(--color-skeleton-inner)" />
                  <Skeleton className="h-4 w-3/4 bg-(--color-skeleton)" />
                  <Skeleton className="h-3 w-2/3 bg-(--color-skeleton-inner)" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
