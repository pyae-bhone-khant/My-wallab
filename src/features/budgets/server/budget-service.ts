import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { getSession } from "@/lib/auth/session";
import { INITIAL_ACCOUNTS } from "@/lib/constants/finance";
import { prisma } from "@/lib/prisma/client";
import { getYearMonthInAppTimeZone } from "@/lib/utils/date";

export type BudgetStatus = "NONE" | "OK" | "NEAR" | "OVER";

export class BudgetServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BudgetServiceError";
  }
}

async function getCurrentUserId() {
  const session = await getSession();
  if (!session) {
    throw new BudgetServiceError("Authentication is required.");
  }
  return session.user.id;
}

async function requireCompletedOnboarding(userId: string) {
  const count = await prisma.moneyAccount.count({
    where: { userId, isDefault: true },
  });
  if (count < INITIAL_ACCOUNTS.length) {
    throw new BudgetServiceError("Complete initial account setup first.");
  }
}

export interface BudgetCategory {
  categoryId: string;
  name: string;
  isDefault: boolean;
  budget: string | null;
  spent: string;
  remaining: string | null;
  percentUsed: number | null;
  status: BudgetStatus;
}

function toStatus(percentUsed: number | null): BudgetStatus {
  if (percentUsed === null) return "NONE";
  if (percentUsed >= 100) return "OVER";
  if (percentUsed >= 80) return "NEAR";
  return "OK";
}

/**
 * Returns every EXPENSE category for the current month with its spend
 * against the recurring monthly budget (if one is set).
 */
export async function getCurrentMonthBudgets(): Promise<{
  year: number;
  month: number;
  budgets: BudgetCategory[];
}> {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const { year, month } = getYearMonthInAppTimeZone();

  const [categories, period] = await Promise.all([
    prisma.category.findMany({
      where: { userId, type: "EXPENSE" },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        isDefault: true,
        monthlyBudget: true,
      },
    }),
    prisma.monthlyPeriod.findUnique({
      where: { userId_year_month: { userId, year, month } },
      select: { id: true },
    }),
  ]);

  const spendByCategory = period
    ? await prisma.transaction.groupBy({
        by: ["categoryId"],
        where: { userId, periodId: period.id, type: "EXPENSE" },
        _sum: { amount: true },
      })
    : [];

  const spentMap = new Map(
    spendByCategory.map((row) => [
      row.categoryId,
      row._sum.amount ?? new Prisma.Decimal(0),
    ]),
  );

  const budgets = categories.map((category) => {
    const spent = spentMap.get(category.id) ?? new Prisma.Decimal(0);
    const budget = category.monthlyBudget;

    let percentUsed: number | null = null;
    let remaining: string | null = null;

    if (budget && budget.greaterThan(0)) {
      percentUsed = spent.dividedBy(budget).times(100).toNumber();
      remaining = budget.minus(spent).toFixed(2);
    }

    return {
      categoryId: category.id,
      name: category.name,
      isDefault: category.isDefault,
      budget: budget?.toFixed(2) ?? null,
      spent: spent.toFixed(2),
      remaining,
      percentUsed,
      status: toStatus(percentUsed),
    };
  });

  return { year, month, budgets };
}
