"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Target } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatMMK } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import type { BudgetCategory, BudgetStatus } from "@/features/budgets/server/budget-service";

const STATUS_STYLES: Record<BudgetStatus, { bar: string; text: string; label: string }> = {
  NONE: { bar: "bg-muted", text: "text-muted-foreground", label: "No budget" },
  OK: { bar: "bg-income", text: "text-income", label: "On track" },
  NEAR: { bar: "bg-amber-500", text: "text-amber-600 dark:text-amber-400", label: "Near limit" },
  OVER: { bar: "bg-expense", text: "text-expense", label: "Over budget" },
};

function BudgetRow({ budget }: { budget: BudgetCategory }) {
  const router = useRouter();
  const [value, setValue] = useState(budget.budget ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const dirty = value.trim() !== (budget.budget ?? "");
  const style = STATUS_STYLES[budget.status];
  const percent = Math.min(budget.percentUsed ?? 0, 100);

  async function save() {
    setIsSaving(true);
    try {
      const trimmed = value.trim();
      const res = await fetch(`/api/categories/${budget.categoryId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          monthlyBudget: trimmed === "" ? null : trimmed,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Could not save budget.");
        return;
      }
      toast.success(`Budget updated for ${budget.name}`);
      router.refresh();
    } catch {
      toast.error("Could not save budget. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{budget.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Spent {formatMMK(budget.spent)}
            {budget.budget !== null && (
              <>
                {" "}of {formatMMK(budget.budget)}
                {budget.remaining !== null && budget.status === "OVER" && (
                  <span className="text-expense"> · over by {formatMMK(String(Math.abs(parseFloat(budget.remaining))))}</span>
                )}
              </>
            )}
          </p>
        </div>
        <div className={cn("shrink-0 text-xs font-semibold", style.text)}>
          {budget.status === "NONE" ? "—" : `${Math.round(budget.percentUsed ?? 0)}%`}
        </div>
      </div>

      {/* Progress bar */}
      {budget.budget !== null && (
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full transition-all", style.bar)}
            style={{ width: `${percent}%` }}
          />
        </div>
      )}

      <div className="mt-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Input
            type="text"
            inputMode="decimal"
            placeholder="Monthly budget (MMK)"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="h-10 pr-14 text-right num"
            aria-label={`Monthly budget for ${budget.name}`}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[10px] font-semibold text-muted-foreground">
            MMK
          </span>
        </div>
        <Button
          size="sm"
          variant={dirty ? "default" : "outline"}
          disabled={!dirty || isSaving}
          onClick={save}
          aria-label={`Save budget for ${budget.name}`}
        >
          {isSaving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : dirty ? (
            <Check className="size-4" />
          ) : (
            <Target className="size-4" />
          )}
        </Button>
      </div>
    </div>
  );
}

export function BudgetManager({ budgets }: { budgets: BudgetCategory[] }) {
  if (budgets.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-10 text-center">
        <p className="text-sm font-medium">No expense categories</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Categories are created during onboarding or when adding transactions.
        </p>
      </div>
    );
  }

  const overCount = budgets.filter((b) => b.status === "OVER").length;
  const nearCount = budgets.filter((b) => b.status === "NEAR").length;

  return (
    <div className="space-y-3">
      {(overCount > 0 || nearCount > 0) && (
        <div
          className={cn(
            "rounded-2xl px-4 py-3 text-sm",
            overCount > 0
              ? "bg-expense/10 text-expense"
              : "bg-amber-500/10 text-amber-700 dark:text-amber-400",
          )}
          role="alert"
        >
          {overCount > 0
            ? `${overCount} categor${overCount === 1 ? "y is" : "ies are"} over budget this month.`
            : `${nearCount} categor${nearCount === 1 ? "y is" : "ies are"} nearing their monthly budget.`}
        </div>
      )}

      {budgets.map((budget) => (
        <BudgetRow key={budget.categoryId} budget={budget} />
      ))}
    </div>
  );
}
