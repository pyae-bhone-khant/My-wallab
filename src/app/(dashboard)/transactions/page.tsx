import type { Metadata } from "next";
import Link from "next/link";

export const instant = false;
import { Plus, TrendingUp, TrendingDown, Filter, AlertTriangle } from "lucide-react";
import { listCurrentUserTransactions } from "@/features/transactions/server/transaction-service";
import { getCurrentMonthBudgets } from "@/features/budgets/server/budget-service";
import { formatMMK } from "@/lib/utils/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Transactions" };

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;
  const [result, budgetData] = await Promise.all([
    listCurrentUserTransactions({
      page: params.page ? parseInt(params.page) : 1,
      pageSize: 20,
      type: params.type as "INCOME" | "EXPENSE" | undefined,
      accountId: params.accountId,
      categoryId: params.categoryId,
      search: params.search,
      from: params.from,
      to: params.to,
    }),
    getCurrentMonthBudgets(),
  ]);
  const { transactions, pagination } = result;

  const overBudget = budgetData.budgets.filter((b) => b.status === "OVER");
  const nearBudget = budgetData.budgets.filter((b) => b.status === "NEAR");

  return (
    <div className="px-4 pt-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-bold">Transactions</h1>
        <div className="flex gap-2">
          <button className="flex size-10 items-center justify-center rounded-xl border border-border bg-card active:opacity-80">
            <Filter className="size-4 text-muted-foreground" />
            <span className="sr-only">Filter</span>
          </button>
          <Link
            href="/transactions/new"
            className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow active:opacity-80"
            aria-label="Add transaction"
          >
            <Plus className="size-5" />
          </Link>
        </div>
      </div>

      {/* Budget warnings */}
      {overBudget.length > 0 && (
        <Link
          href="/budgets"
          className="mb-4 flex items-start gap-3 rounded-2xl bg-expense/10 px-4 py-3 text-expense"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p className="text-xs leading-relaxed">
            <strong>{overBudget.length} categor{overBudget.length === 1 ? "y is" : "ies are"} over budget</strong>{" "}
            this month: {overBudget.map((b) => b.name).join(", ")}. Tap to review.
          </p>
        </Link>
      )}
      {overBudget.length === 0 && nearBudget.length > 0 && (
        <Link
          href="/budgets"
          className="mb-4 flex items-start gap-3 rounded-2xl bg-amber-500/10 px-4 py-3 text-amber-700 dark:text-amber-400"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p className="text-xs leading-relaxed">
            <strong>{nearBudget.length} categor{nearBudget.length === 1 ? "y is" : "ies are"} nearing budget</strong>{" "}
            this month. Tap to review.
          </p>
        </Link>
      )}

      {/* Transaction list */}
      {transactions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-sm font-medium">No transactions</p>
          <p className="text-xs text-muted-foreground mt-1">
            Tap + to add your first income or expense
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-card shadow-sm overflow-hidden">
          {transactions.map((tx, index) => (
            <Link
              key={tx.id}
              href={`/transactions/${tx.id}`}
              className={cn(
                "flex items-center gap-3 px-4 py-3.5 active:bg-muted",
                index < transactions.length - 1 && "border-b border-border",
              )}
            >
              <div
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl",
                  tx.type === "INCOME"
                    ? "bg-income-muted text-income"
                    : "bg-expense-muted text-expense",
                )}
              >
                {tx.type === "INCOME" ? (
                  <TrendingUp className="size-4" />
                ) : (
                  <TrendingDown className="size-4" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{tx.reason}</p>
                <p className="text-xs text-muted-foreground">
                  {tx.category.name} · {tx.account.name} · {tx.date}
                </p>
              </div>
              <p
                className={cn(
                  "text-sm font-bold num shrink-0",
                  tx.type === "INCOME" ? "text-income" : "text-expense",
                )}
              >
                {tx.type === "INCOME" ? "+" : "-"}
                {formatMMK(tx.amount)}
              </p>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="mt-4 flex justify-center gap-3">
          {pagination.page > 1 && (
            <Link
              href={`/transactions?page=${pagination.page - 1}`}
              className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium active:opacity-80"
            >
              Previous
            </Link>
          )}
          <span className="flex items-center px-4 text-sm text-muted-foreground">
            {pagination.page} / {pagination.totalPages}
          </span>
          {pagination.page < pagination.totalPages && (
            <Link
              href={`/transactions?page=${pagination.page + 1}`}
              className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium active:opacity-80"
            >
              Next
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
