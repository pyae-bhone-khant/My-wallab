import { Skeleton } from "@/components/ui/skeleton";

export const instant = false;

export default function ReportsLoading() {
  return (
    <div className="px-4 pt-5 pb-nav" aria-busy="true" aria-label="Loading reports">
      <div className="mb-5 flex items-center justify-between">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-9 w-32 rounded-xl" />
      </div>

      {/* Summary cards */}
      <div className="mb-4 grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-20 rounded-2xl" />
        ))}
      </div>

      {/* Chart */}
      <Skeleton className="mb-4 h-52 w-full rounded-2xl" />

      {/* Breakdowns */}
      <div className="grid grid-cols-2 gap-3">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-40 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
