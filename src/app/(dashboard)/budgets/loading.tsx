import { Skeleton } from "@/components/ui/skeleton";

export const instant = false;

export default function BudgetsLoading() {
  return (
    <div className="px-4 pt-5 pb-nav" aria-busy="true" aria-label="Loading budgets">
      <div className="mb-5 space-y-2">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-3 w-56" />
      </div>
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-40" />
              </div>
              <Skeleton className="h-4 w-10" />
            </div>
            <Skeleton className="mt-3 h-2 w-full rounded-full" />
            <div className="mt-3 flex gap-2">
              <Skeleton className="h-10 flex-1 rounded-xl" />
              <Skeleton className="size-10 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
