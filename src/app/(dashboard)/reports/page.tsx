import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOnboardingStatus } from "@/features/onboarding/server/onboarding";
import { getMonthlyReport, getAvailablePeriods } from "@/features/reports/server/reports-service";
import { getYearMonthInAppTimeZone } from "@/lib/utils/date";
import { formatMMK } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { ReportsChart } from "@/features/reports/components/reports-chart";
import { ReportsPeriodSelector } from "@/features/reports/components/reports-period-selector";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export const instant = false;
export const metadata: Metadata = { title: "Reports" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const status = await getOnboardingStatus();
  if (!status.isComplete) redirect("/onboarding");

  const params = await searchParams;
  const { year: currentYear, month: currentMonth } = getYearMonthInAppTimeZone();
  const year = params.year ? parseInt(params.year) : currentYear;
  const month = params.month ? parseInt(params.month) : currentMonth;

  const [{ period }, { periods: availablePeriods }] = await Promise.all([
    getMonthlyReport({ year, month }),
    getAvailablePeriods(),
  ]);

  return (
    <div className="px-4 pt-5 pb-nav">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-bold">Reports</h1>
        <ReportsPeriodSelector
          periods={availablePeriods}
          currentYear={year}
          currentMonth={month}
        />
      </div>

      {!period ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-sm font-medium">No data for {MONTHS[month - 1]} {year}</p>
          <p className="text-xs text-muted-foreground mt-1">Add transactions to see your report.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-income-muted border border-income/20 p-3">
              <div className="flex size-8 items-center justify-center rounded-lg bg-income/20 text-income mb-2">
                <TrendingUp className="size-4" />
              </div>
              <p className="text-xs text-muted-foreground">Income</p>
              <p className="text-sm font-bold num text-income mt-0.5">{formatMMK(period.totalIncome)}</p>
            </div>
            <div className="rounded-2xl bg-expense-muted border border-expense/20 p-3">
              <div className="flex size-8 items-center justify-center rounded-lg bg-expense/20 text-expense mb-2">
                <TrendingDown className="size-4" />
              </div>
              <p className="text-xs text-muted-foreground">Expense</p>
              <p className="text-sm font-bold num text-expense mt-0.5">{formatMMK(period.totalExpense)}</p>
            </div>
            <div className={cn("rounded-2xl border p-3",
              parseFloat(period.netChange) >= 0
                ? "bg-income-muted border-income/20"
                : "bg-expense-muted border-expense/20",
            )}>
              <div className={cn("flex size-8 items-center justify-center rounded-lg mb-2",
                parseFloat(period.netChange) >= 0 ? "bg-income/20 text-income" : "bg-expense/20 text-expense",
              )}>
                <Minus className="size-4" />
              </div>
              <p className="text-xs text-muted-foreground">Net</p>
              <p className={cn("text-sm font-bold num mt-0.5",
                parseFloat(period.netChange) >= 0 ? "text-income" : "text-expense",
              )}>
                {parseFloat(period.netChange) >= 0 ? "+" : ""}{formatMMK(period.netChange)}
              </p>
            </div>
          </div>

          {/* Trend chart */}
          {period.trendData.length > 0 && (
            <div className="rounded-2xl bg-card border border-border shadow-sm p-4">
              <p className="text-sm font-semibold mb-3">6-Month Trend</p>
              <ReportsChart data={period.trendData} />
            </div>
          )}

          {/* Account balances */}
          <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
            <p className="text-sm font-semibold px-4 pt-4 pb-2">Account Balances</p>
            {period.accountBalances.map((ab, i) => (
              <div key={ab.id} className={cn("flex items-center justify-between px-4 py-3", i < period.accountBalances.length - 1 && "border-b border-border")}>
                <div>
                  <p className="text-sm font-medium">{ab.account.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Opening: <span className="num">{formatMMK(ab.openingBalance)}</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold num">
                    {formatMMK(ab.confirmedClosingBalance ?? ab.calculatedClosingBalance)}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {ab.confirmedClosingBalance ? "Confirmed" : "Calculated"}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Income by category */}
          {period.incomeByCategory.length > 0 && (
            <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
              <p className="text-sm font-semibold px-4 pt-4 pb-2 text-income">Income by Category</p>
              {period.incomeByCategory
                .sort((a, b) => parseFloat(b.total) - parseFloat(a.total))
                .map((cat, i) => (
                  <div key={cat.categoryId} className={cn("flex items-center justify-between px-4 py-3", i < period.incomeByCategory.length - 1 && "border-b border-border")}>
                    <p className="text-sm">{cat.name}</p>
                    <p className="text-sm font-semibold num text-income">{formatMMK(cat.total)}</p>
                  </div>
                ))}
            </div>
          )}

          {/* Expense by category */}
          {period.expenseByCategory.length > 0 && (
            <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
              <p className="text-sm font-semibold px-4 pt-4 pb-2 text-expense">Expense by Category</p>
              {period.expenseByCategory
                .sort((a, b) => parseFloat(b.total) - parseFloat(a.total))
                .map((cat, i) => (
                  <div key={cat.categoryId} className={cn("flex items-center justify-between px-4 py-3", i < period.expenseByCategory.length - 1 && "border-b border-border")}>
                    <p className="text-sm">{cat.name}</p>
                    <p className="text-sm font-semibold num text-expense">{formatMMK(cat.total)}</p>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
