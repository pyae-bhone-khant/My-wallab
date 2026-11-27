import { Skeleton } from "@/components/ui/skeleton";

export const instant = false;

export default function DashboardLoading() {
  return (
    <div className="px-4 pt-5 pb-nav" aria-busy="true" aria-label="Loading dashboard">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="size-10 rounded-xl" />
      </div>

      {/* All Money hero card */}
      <Skeleton className="mb-4 h-32 w-full rounded-2xl" />

      {/* Account cards row */}
      <div className="mb-4 grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>

      {/* Monthly summary */}
      <Skeleton className="mb-4 h-28 w-full rounded-2xl" />

      {/* Recent transactions */}
      <div className="space-y-3">
        <Skeleton className="h-5 w-32" />
        {[0, 1, 2, 3].map((i) => (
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
