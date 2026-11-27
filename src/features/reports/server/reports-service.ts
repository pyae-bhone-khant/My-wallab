import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { getSession } from "@/lib/auth/session";
import { INITIAL_ACCOUNTS } from "@/lib/constants/finance";
import { prisma } from "@/lib/prisma/client";
import { getYearMonthInAppTimeZone } from "@/lib/utils/date";

export class ReportsServiceError extends Error {
  constructor(
    public readonly code: "UNAUTHORIZED" | "ONBOARDING_REQUIRED",
    message: string,
  ) {
    super(message);
    this.name = "ReportsServiceError";
  }
}

async function getCurrentUserId() {
  const session = await getSession();
  if (!session) throw new ReportsServiceError("UNAUTHORIZED", "Authentication is required.");
  return session.user.id;
}

async function requireCompletedOnboarding(userId: string) {
  const count = await prisma.moneyAccount.count({ where: { userId, isDefault: true } });
  if (count < INITIAL_ACCOUNTS.length)
    throw new ReportsServiceError("ONBOARDING_REQUIRED", "Complete initial account setup first.");
}

export interface ReportsQuery {
  year: number;
  month: number;
}

export async function getMonthlyReport(query: ReportsQuery) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const { year, month } = query;

  const period = await prisma.monthlyPeriod.findUnique({
    where: { userId_year_month: { userId, year, month } },
    include: {
      accountBalances: {
        include: { account: { select: { id: true, name: true, type: true } } },
        orderBy: { account: { createdAt: "asc" } },
      },
      transactions: {
        include: { category: { select: { id: true, name: true, type: true } } },
      },
      transfers: {
        include: {
          fromAccount: { select: { id: true, name: true } },
          toAccount: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!period) {
    return { period: null };
  }

  // Income and expense totals
  let totalIncome = new Prisma.Decimal(0);
  let totalExpense = new Prisma.Decimal(0);

  const incomeCategoryMap = new Map<string, { name: string; total: Prisma.Decimal }>();
  const expenseCategoryMap = new Map<string, { name: string; total: Prisma.Decimal }>();

  for (const tx of period.transactions) {
    if (tx.type === "INCOME") {
      totalIncome = totalIncome.plus(tx.amount);
      const existing = incomeCategoryMap.get(tx.categoryId);
      incomeCategoryMap.set(tx.categoryId, {
        name: tx.category.name,
        total: (existing?.total ?? new Prisma.Decimal(0)).plus(tx.amount),
      });
    } else {
      totalExpense = totalExpense.plus(tx.amount);
      const existing = expenseCategoryMap.get(tx.categoryId);
      expenseCategoryMap.set(tx.categoryId, {
        name: tx.category.name,
        total: (existing?.total ?? new Prisma.Decimal(0)).plus(tx.amount),
      });
    }
  }

  const netChange = totalIncome.minus(totalExpense);

  // Monthly trend (last 6 months)
  const trendMonths: { year: number; month: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(year, month - 1 - i, 1);
    trendMonths.push({ year: d.getFullYear(), month: d.getMonth() + 1 });
  }

  const trendData = await Promise.all(
    trendMonths.map(async (ym) => {
      const p = await prisma.monthlyPeriod.findUnique({
        where: { userId_year_month: { userId, year: ym.year, month: ym.month } },
        include: { transactions: { select: { type: true, amount: true } } },
      });

      const inc = p?.transactions
        .filter((t) => t.type === "INCOME")
        .reduce((s, t) => s.plus(t.amount), new Prisma.Decimal(0)) ?? new Prisma.Decimal(0);

      const exp = p?.transactions
        .filter((t) => t.type === "EXPENSE")
        .reduce((s, t) => s.plus(t.amount), new Prisma.Decimal(0)) ?? new Prisma.Decimal(0);

      return {
        year: ym.year,
        month: ym.month,
        income: inc.toFixed(2),
        expense: exp.toFixed(2),
      };
    }),
  );

  return {
    period: {
      id: period.id,
      year: period.year,
      month: period.month,
      status: period.status,
      totalIncome: totalIncome.toFixed(2),
      totalExpense: totalExpense.toFixed(2),
      netChange: netChange.toFixed(2),
      incomeByCategory: Array.from(incomeCategoryMap.entries()).map(([id, v]) => ({
        categoryId: id,
        name: v.name,
        total: v.total.toFixed(2),
      })),
      expenseByCategory: Array.from(expenseCategoryMap.entries()).map(([id, v]) => ({
        categoryId: id,
        name: v.name,
        total: v.total.toFixed(2),
      })),
      accountBalances: period.accountBalances.map((ab) => ({
        id: ab.id,
        account: ab.account,
        openingBalance: ab.openingBalance.toFixed(2),
        calculatedClosingBalance: ab.calculatedClosingBalance.toFixed(2),
        confirmedClosingBalance: ab.confirmedClosingBalance?.toFixed(2) ?? null,
        adjustmentDifference: ab.adjustmentDifference?.toFixed(2) ?? null,
        needsReview: ab.needsReview,
      })),
      trendData,
    },
  };
}

export async function getAvailablePeriods() {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const periods = await prisma.monthlyPeriod.findMany({
    where: { userId },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    select: { id: true, year: true, month: true, status: true },
  });

  return { periods };
}

export async function getAccountsWithCurrentBalance() {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const { year, month } = getYearMonthInAppTimeZone();

  const accounts = await prisma.moneyAccount.findMany({
    where: { userId, isActive: true },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    include: {
      monthlyBalances: {
        where: { period: { userId_year_month: { userId, year, month } } },
        take: 1,
        select: {
          openingBalance: true,
          calculatedClosingBalance: true,
          confirmedClosingBalance: true,
          periodId: true,
          period: { select: { status: true } },
        },
      },
    },
  });

  return accounts.map((a) => {
    const bal = a.monthlyBalances[0];
    let currentBalance = new Prisma.Decimal(0);
    if (bal) {
      currentBalance =
        bal.period.status === "CONFIRMED" && bal.confirmedClosingBalance
          ? bal.confirmedClosingBalance
          : bal.calculatedClosingBalance;
    }
    return {
      id: a.id,
      name: a.name,
      type: a.type,
      isActive: a.isActive,
      currentBalance: currentBalance.toFixed(2),
    };
  });
}
