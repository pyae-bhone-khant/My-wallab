import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Plus, Wallet, Smartphone, Landmark, Package } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { getOnboardingStatus } from "@/features/onboarding/server/onboarding";
import { listCurrentUserAccounts } from "@/features/accounts/server/account-service";
import { prisma } from "@/lib/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import { formatMMK } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import Link from "next/link";

export const instant = false;
export const metadata: Metadata = { title: "Accounts" };

function AccountIcon({ type }: { type: string }) {
  if (type === "CASH") return <Wallet className="size-5" />;
  if (type === "MOBILE_WALLET") return <Smartphone className="size-5" />;
  if (type === "BANK_ACCOUNT") return <Landmark className="size-5" />;
  return <Package className="size-5" />;
}

function accountColor(type: string, name: string) {
  if (name.toLowerCase().includes("kbz")) return "bg-blue-500/10 text-blue-600 dark:text-blue-400";
  if (name.toLowerCase().includes("aya")) return "bg-purple-500/10 text-purple-600 dark:text-purple-400";
  if (type === "CASH") return "bg-green-500/10 text-green-600 dark:text-green-400";
  if (type === "MOBILE_WALLET") return "bg-orange-500/10 text-orange-600 dark:text-orange-400";
  if (type === "BANK_ACCOUNT") return "bg-sky-500/10 text-sky-600 dark:text-sky-400";
  return "bg-muted text-muted-foreground";
}

export default async function AccountsPage() {
  const user = await getCurrentUser();
  const status = await getOnboardingStatus();
  if (!status.isComplete) redirect("/onboarding");

  const accounts = await listCurrentUserAccounts(true);

  // Compute balances
  const accountsWithBalance = await Promise.all(
    accounts.map(async (account) => {
      const latestBalance = await prisma.monthlyAccountBalance.findFirst({
        where: { userId: user.id, accountId: account.id },
        orderBy: [{ period: { year: "desc" } }, { period: { month: "desc" } }],
        include: { period: { select: { status: true } } },
      });

      let currentBalance = new Prisma.Decimal(0);
      if (latestBalance) {
        if (latestBalance.period.status === "CONFIRMED" && latestBalance.confirmedClosingBalance) {
          currentBalance = latestBalance.confirmedClosingBalance;
        } else {
          const [txTotals, transferIn, transferOut] = await Promise.all([
            prisma.transaction.groupBy({
              by: ["type"],
              where: { userId: user.id, accountId: account.id, periodId: latestBalance.periodId },
              _sum: { amount: true },
            }),
            prisma.transfer.aggregate({
              where: { userId: user.id, toAccountId: account.id, periodId: latestBalance.periodId },
              _sum: { amount: true },
            }),
            prisma.transfer.aggregate({
              where: { userId: user.id, fromAccountId: account.id, periodId: latestBalance.periodId },
              _sum: { amount: true },
            }),
          ]);
          const income = txTotals.find((t) => t.type === "INCOME")?._sum.amount ?? new Prisma.Decimal(0);
          const expense = txTotals.find((t) => t.type === "EXPENSE")?._sum.amount ?? new Prisma.Decimal(0);
          currentBalance = latestBalance.openingBalance
            .plus(income)
            .minus(expense)
            .plus(transferIn._sum.amount ?? 0)
            .minus(transferOut._sum.amount ?? 0);
        }
      }
      return { ...account, currentBalance };
    }),
  );

  const totalBalance = accountsWithBalance
    .filter((a) => a.isActive)
    .reduce((sum, a) => sum.plus(a.currentBalance), new Prisma.Decimal(0));

  return (
    <div className="px-4 pt-5 pb-nav">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-bold">Accounts</h1>
        <Link
          href="/accounts/new"
          className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow active:opacity-80"
          aria-label="Add account"
        >
          <Plus className="size-5" />
        </Link>
      </div>

      {/* Total */}
      <div className="rounded-2xl bg-card border border-border shadow-sm p-4 mb-5">
        <p className="text-xs text-muted-foreground">Total Balance (Active)</p>
        <p className="text-2xl font-bold num mt-1">{formatMMK(totalBalance)}</p>
        <p className="text-xs text-muted-foreground">MMK</p>
      </div>

      {/* Account list */}
      <div className="space-y-3">
        {accountsWithBalance.map((account) => (
          <Link
            key={account.id}
            href={`/accounts/${account.id}`}
            className={cn(
              "flex items-center gap-4 rounded-2xl bg-card border border-border p-4 shadow-sm active:opacity-80",
              !account.isActive && "opacity-50",
            )}
          >
            <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", accountColor(account.type, account.name))}>
              <AccountIcon type={account.type} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{account.name}</p>
              <p className="text-xs text-muted-foreground capitalize">
                {account.type.replace("_", " ").toLowerCase()}
                {!account.isActive && " · Inactive"}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-bold num">{formatMMK(account.currentBalance)}</p>
              <p className="text-[10px] text-muted-foreground">MMK</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
