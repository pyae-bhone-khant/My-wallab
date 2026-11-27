import { Skeleton } from "@/components/ui/skeleton";

export const instant = false;

export default function AuthLoading() {
  return (
    <div className="w-full max-w-sm" aria-busy="true" aria-label="Loading">
      <div className="rounded-2xl bg-card p-6 shadow-sm">
        <div className="mb-6 space-y-2">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-3.5 w-44" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
