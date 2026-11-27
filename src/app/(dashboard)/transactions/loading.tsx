import { Skeleton } from "@/components/ui/skeleton";

export const instant = false;

export default function TransactionsLoading() {
  return (
    <div className="px-4 pt-5 pb-nav" aria-busy="true" aria-label="Loading transactions">
      <div className="mb-5 flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="size-10 rounded-xl" />
      </div>

      {/* Search + filters */}
      <Skeleton className="mb-3 h-11 w-full rounded-xl" />
      <div className="mb-5 flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-8 w-20 rounded-full" />
        ))}
      </div>

      {/* Transaction rows */}
      <div className="space-y-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
            <Skeleton className="size-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
