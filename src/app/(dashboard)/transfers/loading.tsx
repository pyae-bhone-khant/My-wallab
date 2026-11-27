import { Skeleton } from "@/components/ui/skeleton";

export const instant = false;

export default function TransfersLoading() {
  return (
    <div className="px-4 pt-5 pb-nav" aria-busy="true" aria-label="Loading transfers">
      <div className="mb-5 flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="size-10 rounded-xl" />
      </div>

      {/* Explanation banner */}
      <Skeleton className="mb-5 h-16 w-full rounded-2xl" />

      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="size-4 rounded" />
                <Skeleton className="h-4 w-16" />
              </div>
              <Skeleton className="h-4 w-20" />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
