import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, TrendingUp, TrendingDown, ArrowLeftRight } from "lucide-react";
import { getCurrentUserAccount } from "@/features/accounts/server/account-service";
import { AccountServiceError } from "@/features/accounts/server/account-service";
import { listCurrentUserTransactions } from "@/features/transactions/server/transaction-service";
import { formatMMK } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { EditAccountPanel } from "@/features/accounts/components/edit-account-panel";

export const instant = false;
export const metadata: Metadata = { title: "Account Detail" };

export default async function AccountDetailPage({
  params,
}: {
  params: Promise<{ accountId: string }>;
}) {
  const { accountId } = await params;

  let account;
  try {
    account = await getCurrentUserAccount(accountId);
  } catch (e) {
    if (e instanceof AccountServiceError && e.code === "NOT_FOUND") notFound();
    throw e;
  }

  const { transactions } = await listCurrentUserTransactions({
    accountId,
    page: 1,
    pageSize: 20,
  });

  return (
    <div className="px-4 pt-5 pb-nav">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <Link
          href="/accounts"
          className="flex size-9 items-center justify-center rounded-xl border border-border bg-card active:opacity-80"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="flex-1 text-xl font-bold truncate">{account.name}</h1>
        <EditAccountPanel account={account} />
      </div>

      {/* Balance card */}
      <div className="rounded-2xl bg-card border border-border shadow-sm p-5 mb-5">
        <p className="text-xs text-muted-foreground">Current Balance</p>
        <p className="text-3xl font-bold num mt-1">{formatMMK(account.currentBalance ?? "0")}</p>
        <p className="text-xs text-muted-foreground mt-1">MMK · {account.type.replace("_", " ")}</p>
        {!account.isActive && (
          <span className="mt-2 inline-block rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            Inactive
          </span>
        )}
      </div>

      {/* Recent activity */}
      <h2 className="text-sm font-semibold mb-3">Recent Activity</h2>

      {transactions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-sm font-medium">No transactions</p>
          <p className="text-xs text-muted-foreground mt-1">Transactions on this account will appear here.</p>
        </div>
      ) : (
        <div className="rounded-2xl bg-card shadow-sm overflow-hidden">
          {transactions.map((tx, i) => (
            <Link
              key={tx.id}
              href={`/transactions/${tx.id}`}
              className={cn(
                "flex items-center gap-3 px-4 py-3.5 active:bg-muted",
                i < transactions.length - 1 && "border-b border-border",
              )}
            >
              <div
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl",
                  tx.type === "INCOME" ? "bg-income-muted text-income" : "bg-expense-muted text-expense",
                )}
              >
                {tx.type === "INCOME" ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{tx.reason}</p>
                <p className="text-xs text-muted-foreground">{tx.category.name} · {tx.date}</p>
              </div>
              <p className={cn("text-sm font-bold num shrink-0", tx.type === "INCOME" ? "text-income" : "text-expense")}>
                {tx.type === "INCOME" ? "+" : "-"}{formatMMK(tx.amount)}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
