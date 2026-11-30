import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const instant = false;
import Link from "next/link";
import {
  Plus,
  Minus,
  ArrowLeftRight,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Banknote,
  Smartphone,
  Bell,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { getOnboardingStatus } from "@/features/onboarding/server/onboarding";
import { prisma } from "@/lib/prisma/client";
import { getYearMonthInAppTimeZone } from "@/lib/utils/date";
import { Prisma } from "@/generated/prisma/client";
import { formatMMK } from "@/lib/utils/money";
import { cn } from "@/lib/utils";
import { LogoutButton } from "@/features/auth/components/logout-button";

export const metadata: Metadata = {
  title: "Dashboard",
};

// ─── Data fetching ───────────────────────────────────────
async function getDashboardData(userId: string) {
  const { year, month } = getYearMonthInAppTimeZone();

  const [accounts, currentPeriod, recentTransactions] = await Promise.all([
    // All active accounts + latest monthly balance
    prisma.moneyAccount.findMany({
      where: { userId, isActive: true },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      include: {
        monthlyBalances: {
          orderBy: [{ period: { year: "desc" } }, { period: { month: "desc" } }],
          take: 12,
          include: {
            period: { select: { year: true, month: true, status: true } },
          },
        },
      },
    }),

    // Current period summary
    prisma.monthlyPeriod.findUnique({
      where: { userId_year_month: { userId, year, month } },
      include: {
        transactions: {
          select: { type: true, amount: true },
        },
      },
    }),

    // Recent transactions (last 5)
    prisma.transaction.findMany({
      where: { userId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 5,
      include: {
        account: { select: { name: true } },
        category: { select: { name: true } },
      },
    }),
  ]);

  // Calculate current balance per account
  const accountsWithBalance = await Promise.all(
    accounts.map(async (account) => {
      // Prefer the current month's balance; fall back to the latest period
      // (e.g. a carried-forward future period) when none exists yet.
      const latestBalance =
        account.monthlyBalances.find(
          (b) => b.period.year === year && b.period.month === month,
        ) ?? account.monthlyBalances[0];
      let currentBalance = new Prisma.Decimal(0);

      if (latestBalance) {
        if (
          latestBalance.period.status === "CONFIRMED" &&
          latestBalance.confirmedClosingBalance !== null &&
          !latestBalance.needsReview
        ) {
          currentBalance = latestBalance.confirmedClosingBalance;
        } else {
          // Live calculation
          const [txTotals, transferIn, transferOut] = await Promise.all([
            prisma.transaction.groupBy({
              by: ["type"],
              where: { userId, accountId: account.id, periodId: latestBalance.periodId },
              _sum: { amount: true },
            }),
            prisma.transfer.aggregate({
              where: { userId, toAccountId: account.id, periodId: latestBalance.periodId },
              _sum: { amount: true },
            }),
            prisma.transfer.aggregate({
              where: { userId, fromAccountId: account.id, periodId: latestBalance.periodId },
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

  const totalBalance = accountsWithBalance.reduce(
    (sum, a) => sum.plus(a.currentBalance),
    new Prisma.Decimal(0),
  );

  const monthIncome =
    currentPeriod?.transactions
      .filter((t) => t.type === "INCOME")
      .reduce((sum, t) => sum.plus(t.amount), new Prisma.Decimal(0)) ??
    new Prisma.Decimal(0);

  const monthExpense =
    currentPeriod?.transactions
      .filter((t) => t.type === "EXPENSE")
      .reduce((sum, t) => sum.plus(t.amount), new Prisma.Decimal(0)) ??
    new Prisma.Decimal(0);

  return {
    accounts: accountsWithBalance,
    totalBalance,
    monthIncome,
    monthExpense,
    recentTransactions,
  };
}

// ─── Account icon helper ────────────────────────────────
function AccountIcon({ type, name }: { type: string; name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes("kbz") || lower.includes("aya") || type === "MOBILE_WALLET") {
    return <Smartphone className="size-5" />;
  }
  return <Banknote className="size-5" />;
}

const accountColorMap: Record<string, string> = {
  Cash: "bg-account-cash/10 text-account-cash",
  KBZPay: "bg-account-kbzpay/10 text-account-kbzpay",
  "AYA Pay": "bg-account-ayapay/10 text-account-ayapay",
};

function getAccountColor(name: string) {
  return accountColorMap[name] ?? "bg-account-other/10 text-account-other";
}

const monthNames = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// ─── Page ───────────────────────────────────────────────
export default async function DashboardPage() {
  const [user, onboarding] = await Promise.all([
    getCurrentUser(),
    getOnboardingStatus(),
  ]);

  if (!onboarding.isComplete) redirect("/onboarding");

  const data = await getDashboardData(user.id);
  const firstName = user.name.split(" ")[0];
  const { year, month } = getYearMonthInAppTimeZone();
  const monthLabel = `${monthNames[month - 1]} ${year}`;

  return (
    <div className="flex flex-col">
      {/* ── Hero section ─────────────────────────── */}
      <div className="bg-hero px-4 pb-8 pt-safe">
        {/* Top bar */}
        <div className="flex items-center justify-between py-4">
          <div>
            <p className="text-xs text-hero-muted">Good day 👋</p>
            <p className="text-base font-bold text-hero-foreground">{firstName}</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="flex size-9 items-center justify-center rounded-xl bg-white/15 text-hero-foreground active:bg-white/25">
              <Bell className="size-4" />
              <span className="sr-only">Notifications</span>
            </button>
            <LogoutButton />
          </div>
        </div>

        {/* Total balance */}
        <div className="mt-2 text-center">
          <p className="text-sm text-hero-muted">Total balance</p>
          <p className="mt-1 text-4xl font-bold tracking-tight text-hero-foreground num">
            {formatMMK(data.totalBalance)}
          </p>
          <p className="mt-1 text-xs text-hero-muted">MMK · {monthLabel}</p>
        </div>

        {/* Month income / expense pills */}
        <div className="mt-5 flex justify-center gap-3">
          <div className="flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2">
            <TrendingUp className="size-4 text-green-300" />
            <div>
              <p className="text-[10px] text-hero-muted">Income</p>
              <p className="text-sm font-bold text-hero-foreground num">
                {formatMMK(data.monthIncome)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2">
            <TrendingDown className="size-4 text-red-300" />
            <div>
              <p className="text-[10px] text-hero-muted">Expense</p>
              <p className="text-sm font-bold text-hero-foreground num">
                {formatMMK(data.monthExpense)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Quick actions ─────────────────────────── */}
      <div className="-mt-5 px-4">
        <div className="rounded-2xl bg-card shadow-lg p-4">
          <div className="grid grid-cols-3 gap-3">
            <Link
              href="/transactions?action=income"
              className="flex flex-col items-center gap-2 rounded-xl bg-income-muted px-3 py-3.5 text-income active:opacity-80"
            >
              <div className="flex size-10 items-center justify-center rounded-xl bg-income/15">
                <Plus className="size-5" />
              </div>
              <span className="text-xs font-semibold">Income</span>
            </Link>
            <Link
              href="/transactions?action=expense"
              className="flex flex-col items-center gap-2 rounded-xl bg-expense-muted px-3 py-3.5 text-expense active:opacity-80"
            >
              <div className="flex size-10 items-center justify-center rounded-xl bg-expense/15">
                <Minus className="size-5" />
              </div>
              <span className="text-xs font-semibold">Expense</span>
            </Link>
            <Link
              href="/transfers?action=new"
              className="flex flex-col items-center gap-2 rounded-xl bg-transfer-muted px-3 py-3.5 text-transfer active:opacity-80"
            >
              <div className="flex size-10 items-center justify-center rounded-xl bg-transfer/15">
                <ArrowLeftRight className="size-5" />
              </div>
              <span className="text-xs font-semibold">Transfer</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ── Account cards (horizontal scroll) ────── */}
      <div className="mt-6 px-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold">My Accounts</h2>
          <Link
            href="/accounts"
            className="flex items-center gap-0.5 text-xs font-medium text-primary"
          >
            See all <ChevronRight className="size-3.5" />
          </Link>
        </div>
        <div className="flex gap-3 overflow-x-auto snap-x-mandatory pb-1 -mx-4 px-4">
          {data.accounts.map((account) => (
            <div
              key={account.id}
              className="snap-start shrink-0 w-40 rounded-2xl bg-card border border-border p-4 shadow-sm"
            >
              <div
                className={cn(
                  "flex size-9 items-center justify-center rounded-xl mb-3",
                  getAccountColor(account.name),
                )}
              >
                <AccountIcon type={account.type} name={account.name} />
              </div>
              <p className="text-xs text-muted-foreground truncate">{account.name}</p>
              <p className="mt-1 text-sm font-bold num leading-tight">
                {formatMMK(account.currentBalance)}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">MMK</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Recent transactions ───────────────────── */}
      <div className="mt-6 px-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold">Recent</h2>
          <Link
            href="/transactions"
            className="flex items-center gap-0.5 text-xs font-medium text-primary"
          >
            See all <ChevronRight className="size-3.5" />
          </Link>
        </div>

        {data.recentTransactions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
            <p className="text-sm font-medium">No transactions yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Tap &quot;Income&quot; or &quot;Expense&quot; above to get started
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-card shadow-sm overflow-hidden">
            {data.recentTransactions.map((tx, index) => (
              <div
                key={tx.id}
                className={cn(
                  "flex items-center gap-3 px-4 py-3.5",
                  index < data.recentTransactions.length - 1 &&
                    "border-b border-border",
                )}
              >
                {/* Type indicator */}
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

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{tx.reason}</p>
                  <p className="text-xs text-muted-foreground">
                    {tx.category.name} · {tx.account.name}
                  </p>
                </div>

                {/* Amount */}
                <p
                  className={cn(
                    "text-sm font-bold num shrink-0",
                    tx.type === "INCOME" ? "text-income" : "text-expense",
                  )}
                >
                  {tx.type === "INCOME" ? "+" : "-"}
                  {formatMMK(tx.amount)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
