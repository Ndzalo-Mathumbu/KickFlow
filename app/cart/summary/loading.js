import { Skeleton } from "../../_components/UI/skeleton";

// Loading skeleton for the dedicated /cart/summary route.
export default function CartSummaryLoading() {
  return (
    <div className="mx-auto flex w-full max-w-2xl min-w-0 flex-col gap-6 pb-28 pt-8 sm:px-2 sm:pt-10 lg:pb-16 lg:pt-12">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-9 w-32 rounded-full bg-(--color-skeleton)" />
        <Skeleton className="h-9 w-32 rounded-full bg-(--color-skeleton-inner)" />
      </div>
      <Skeleton className="h-8 w-56 bg-(--color-skeleton)" />
      <Skeleton className="h-18 w-full rounded-2xl bg-(--color-skeleton)" />
      <Skeleton className="h-32 w-full rounded-3xl bg-(--color-skeleton-inner)" />
      <div className="space-y-5 rounded-3xl border border-(--color-border)/45 bg-(--color-surface-secondary)/35 p-6">
        <Skeleton className="h-4 w-36 bg-(--color-skeleton)" />
        <div className="space-y-3 border-y border-(--color-border)/35 py-5">
          <Skeleton className="h-4 w-full bg-(--color-skeleton-inner)" />
          <Skeleton className="h-4 w-full bg-(--color-skeleton-inner)" />
          <Skeleton className="h-4 w-full bg-(--color-skeleton-inner)" />
          <Skeleton className="h-6 w-full bg-(--color-skeleton)" />
        </div>
        <Skeleton className="h-40 w-full rounded-2xl bg-(--color-skeleton-inner)" />
        <Skeleton className="h-13 w-full rounded-full bg-(--color-skeleton)" />
      </div>
    </div>
  );
}
