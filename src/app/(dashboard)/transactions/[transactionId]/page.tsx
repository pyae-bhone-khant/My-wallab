import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, TrendingUp, TrendingDown } from "lucide-react";
import {
  getCurrentUserTransaction,
} from "@/features/transactions/server/transaction-service";
import { TransactionServiceError } from "@/features/transactions/server/transaction-service";
import { listCurrentUserAccounts } from "@/features/accounts/server/account-service";
import { prisma } from "@/lib/prisma/client";
import { getCurrentUser } from "@/lib/auth/session";
import { formatMMK } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { EditTransactionPanel } from "@/features/transactions/components/edit-transaction-panel";

export const instant = false;
export const metadata: Metadata = { title: "Transaction Detail" };

export default async function TransactionDetailPage({
  params,
}: {
  params: Promise<{ transactionId: string }>;
}) {
  const { transactionId } = await params;
  const user = await getCurrentUser();

  let transaction;
  try {
    transaction = await getCurrentUserTransaction(transactionId);
  } catch (e) {
    if (e instanceof TransactionServiceError && e.code === "NOT_FOUND") notFound();
    throw e;
  }

  const [accounts, categories] = await Promise.all([
    listCurrentUserAccounts(),
    prisma.category.findMany({
      where: { userId: user.id },
      orderBy: [{ type: "asc" }, { name: "asc" }],
      select: { id: true, name: true, type: true },
    }),
  ]);

  const isIncome = transaction.type === "INCOME";

  return (
    <div className="px-4 pt-5 pb-nav">
      <div className="flex items-center gap-3 mb-5">
        <Link
          href="/transactions"
          className="flex size-9 items-center justify-center rounded-xl border border-border bg-card active:opacity-80"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="flex-1 text-xl font-bold truncate">Transaction</h1>
        <EditTransactionPanel
          transaction={transaction}
          accounts={accounts.map((a) => ({ id: a.id, name: a.name, type: a.type }))}
          categories={categories}
        />
      </div>

      {/* Detail card */}
      <div
        className={cn(
          "rounded-2xl p-5 mb-5",
          isIncome ? "bg-income-muted" : "bg-expense-muted",
        )}
      >
        <div className={cn("flex size-12 items-center justify-center rounded-2xl mb-3", isIncome ? "bg-income/20 text-income" : "bg-expense/20 text-expense")}>
          {isIncome ? <TrendingUp className="size-6" /> : <TrendingDown className="size-6" />}
        </div>
        <p className={cn("text-3xl font-bold num", isIncome ? "text-income" : "text-expense")}>
          {isIncome ? "+" : "-"}{formatMMK(transaction.amount)}
        </p>
        <p className="text-sm text-muted-foreground mt-1">MMK</p>
      </div>

      {/* Info rows */}
      <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
        {[
          { label: "Reason", value: transaction.reason },
          { label: "Account", value: transaction.account.name },
          { label: "Category", value: transaction.category.name },
          { label: "Date", value: transaction.date },
          { label: "Type", value: isIncome ? "Income" : "Expense" },
        ].map(({ label, value }) => (
          <div key={label} className="flex items-center justify-between px-4 py-3.5 border-b last:border-0 border-border">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-sm font-medium">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
