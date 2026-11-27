import { Skeleton } from "@/components/ui/skeleton";

export const instant = false;

export default function SettingsLoading() {
  return (
    <div className="px-4 pt-5 pb-nav" aria-busy="true" aria-label="Loading settings">
      <Skeleton className="mb-5 h-6 w-24" />

      {/* Profile card */}
      <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
        <Skeleton className="size-12 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
      </div>

      {/* Sections */}
      {[0, 1, 2].map((section) => (
        <div key={section} className="mb-5">
          <Skeleton className="mb-2 h-3 w-20" />
          <div className="rounded-2xl border border-border bg-card">
            {[0, 1].map((row) => (
              <div key={row} className="flex items-center justify-between border-b border-border px-4 py-3.5 last:border-0">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
