import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOnboardingStatus } from "@/features/onboarding/server/onboarding";
import { getCurrentMonthBudgets } from "@/features/budgets/server/budget-service";
import { BudgetManager } from "@/features/budgets/components/budget-manager";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const instant = false;
export const metadata: Metadata = { title: "Budgets" };

export default async function BudgetsPage() {
  const status = await getOnboardingStatus();
  if (!status.isComplete) redirect("/onboarding");

  const { year, month, budgets } = await getCurrentMonthBudgets();

  return (
    <div className="px-4 pt-5 pb-nav">
      <div className="mb-1">
        <h1 className="text-xl font-bold">Budgets</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Monthly spending limits per expense category · {MONTH_NAMES[month - 1]} {year}
        </p>
      </div>

      <div className="mt-5">
        <BudgetManager budgets={budgets} />
      </div>
    </div>
  );
}
