import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { getOnboardingStatus } from "@/features/onboarding/server/onboarding";
import { listCurrentUserPeriods } from "@/features/monthly-periods/server/monthly-period-service";
import { ConfirmToggle } from "@/features/monthly-periods/components/confirm-toggle";
import { getYearMonthInAppTimeZone } from "@/lib/utils/date";

export const instant = false;
export const metadata: Metadata = { title: "Monthly Closing" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default async function ClosingPage() {
  const status = await getOnboardingStatus();
  if (!status.isComplete) redirect("/onboarding");

  const { periods } = await listCurrentUserPeriods();
  const { month: currentMonth, year: currentYear } =
    getYearMonthInAppTimeZone();
  const currentPeriods = periods.filter(
    (period) => period.month === currentMonth && period.year === currentYear,
  );

  return (
    <div className="px-4 pt-5 pb-nav">
      <div className="flex items-center gap-3 mb-5">
        <Link
          href="/dashboard"
          className="flex size-9 items-center justify-center rounded-xl border border-border bg-card active:opacity-80"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="text-xl font-bold">Monthly Closing</h1>
      </div>

      {currentPeriods.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-sm font-medium">No period for this month yet</p>
          <p className="text-xs text-muted-foreground mt-1">The current month appears here when you add transactions.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {currentPeriods.map((period) => (
            <div
              key={period.id}
              className="flex items-center justify-between rounded-2xl bg-card border border-border shadow-sm px-4 py-3"
            >
              <p className="text-sm font-semibold">
                {MONTHS[(period.month - 1) % 12]} {period.year}
              </p>
              <ConfirmToggle
                periodId={period.id}
                confirmed={period.status === "CONFIRMED"}
                balances={period.accountBalances.map((ab) => ({
                  id: ab.id,
                  calculatedClosingBalance: ab.calculatedClosingBalance,
                }))}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
