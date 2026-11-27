import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <div className="px-4 pt-5">
      <h1 className="text-xl font-bold mb-5">Reports</h1>

      <div className="rounded-2xl border border-dashed border-border p-10 text-center">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <BarChart3 className="size-6" />
        </div>
        <p className="text-sm font-medium">Monthly reports</p>
        <p className="text-xs text-muted-foreground mt-1">
          Full reports with charts come in the next implementation step.
        </p>
      </div>
    </div>
  );
}
