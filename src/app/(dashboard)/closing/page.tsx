import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { getOnboardingStatus } from "@/features/onboarding/server/onboarding";
import { listCurrentUserPeriods } from "@/features/monthly-periods/server/monthly-period-service";
import { formatMMK } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { ClosingPanel } from "@/features/monthly-periods/components/closing-panel";

export const instant = false;
export const metadata: Metadata = { title: "Monthly Closing" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function statusColor(status: string) {
  if (status === "CONFIRMED") return "text-income bg-income-muted";
  if (status === "PENDING_REVIEW") return "text-amber-600 bg-amber-500/10 dark:text-amber-400";
  return "text-muted-foreground bg-muted";
}

function statusLabel(status: string) {
  if (status === "CONFIRMED") return "Confirmed";
  if (status === "PENDING_REVIEW") return "Needs Review";
  return "Open";
}

export default async function ClosingPage() {
  const status = await getOnboardingStatus();
  if (!status.isComplete) redirect("/onboarding");

  const { periods } = await listCurrentUserPeriods();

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

      <div className="rounded-2xl bg-blue-500/10 border border-blue-500/20 p-4 mb-5">
        <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 mb-1">How it works</p>
        <p className="text-xs text-blue-600 dark:text-blue-400 leading-relaxed">
          At month-end, compare your calculated and actual balances. Confirm the actual closing
          balance for each account. The confirmed balance becomes next month&apos;s opening balance.
        </p>
      </div>

      {periods.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-sm font-medium">No monthly periods yet</p>
          <p className="text-xs text-muted-foreground mt-1">Periods are created when you add transactions.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {periods.map((period) => {
            const needsReview = period.accountBalances.some((ab) => ab.needsReview);
            return (
              <div key={period.id} className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
                {/* Period header */}
                <div className="flex items-center justify-between p-4 border-b border-border">
                  <div>
                    <p className="text-sm font-semibold">
                      {MONTHS[(period.month - 1) % 12]} {period.year}
                    </p>
                    {period.confirmedAt && (
                      <p className="text-xs text-muted-foreground">
                        Confirmed {new Date(period.confirmedAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {needsReview && (
                      <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="size-3" /> Review
                      </span>
                    )}
                    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", statusColor(period.status))}>
                      {statusLabel(period.status)}
                    </span>
                  </div>
                </div>

                {/* Account balances */}
                <div className="divide-y divide-border">
                  {period.accountBalances.map((ab) => (
                    <div key={ab.id} className="px-4 py-3">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-medium">{ab.account.name}</p>
                        {ab.needsReview && <AlertTriangle className="size-3.5 text-amber-500" />}
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Calculated</span>
                        <span className="num font-medium text-foreground">{formatMMK(ab.calculatedClosingBalance)}</span>
                      </div>
                      {ab.confirmedClosingBalance && (
                        <>
                          <div className="flex justify-between text-xs text-muted-foreground mt-0.5">
                            <span>Confirmed</span>
                            <span className="num font-medium text-income">{formatMMK(ab.confirmedClosingBalance)}</span>
                          </div>
                          {ab.adjustmentDifference && ab.adjustmentDifference !== "0.00" && (
                            <div className="flex justify-between text-xs mt-0.5">
                              <span className="text-muted-foreground">Adjustment</span>
                              <span className={cn("num font-medium", parseFloat(ab.adjustmentDifference) >= 0 ? "text-income" : "text-expense")}>
                                {parseFloat(ab.adjustmentDifference) >= 0 ? "+" : ""}{formatMMK(ab.adjustmentDifference)}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="p-4 border-t border-border">
                  <ClosingPanel period={period} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
