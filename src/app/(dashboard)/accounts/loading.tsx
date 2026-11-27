import { Skeleton } from "@/components/ui/skeleton";

export const instant = false;

export default function AccountsLoading() {
  return (
    <div className="px-4 pt-5 pb-nav" aria-busy="true" aria-label="Loading accounts">
      <div className="mb-5 flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-3 w-32" />
        </div>
        <Skeleton className="size-10 rounded-xl" />
      </div>

      {/* Total balance strip */}
      <Skeleton className="mb-4 h-16 w-full rounded-2xl" />

      {/* Account cards */}
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-11 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-16" />
              </div>
              <Skeleton className="h-5 w-28" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
