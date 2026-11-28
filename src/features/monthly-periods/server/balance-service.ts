import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { getYearMonthInAppTimeZone } from "@/lib/utils/date";

export type FinancialPeriodErrorCode =
  | "PERIOD_NOT_FOUND"
  | "PERIOD_CONFIRMED"
  | "ACCOUNT_PERIOD_NOT_FOUND";

export class FinancialPeriodError extends Error {
  constructor(
    public readonly code: FinancialPeriodErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "FinancialPeriodError";
  }
}

export async function requireEditableAccountPeriod(
  transaction: Prisma.TransactionClient,
  userId: string,
  accountId: string,
  date: Date,
) {
  const { year, month } = getYearMonthInAppTimeZone(date);
  const period = await transaction.monthlyPeriod.findUnique({
    where: { userId_year_month: { userId, year, month } },
    select: { id: true, status: true, year: true, month: true },
  });

  if (!period) {
    throw new FinancialPeriodError(
      "PERIOD_NOT_FOUND",
      "No monthly period exists for this date. Complete or open the required month first.",
    );
  }

  if (period.status === "CONFIRMED") {
    throw new FinancialPeriodError(
      "PERIOD_CONFIRMED",
      "Confirmed months are locked. Reopen the month before changing activity.",
    );
  }

  let accountBalance = await transaction.monthlyAccountBalance.findFirst({
    where: { userId, periodId: period.id, accountId },
    select: { id: true },
  });

  if (!accountBalance) {
    // Self-heal: accounts created before period provisioning (or mid-month)
    // have no balance row yet. Create one at zero opening if the account is
    // real, belongs to this user, and is active.
    const account = await transaction.moneyAccount.findFirst({
      where: { id: accountId, userId, isActive: true },
      select: { id: true },
    });

    if (account) {
      accountBalance = await transaction.monthlyAccountBalance.create({
        data: {
          userId,
          periodId: period.id,
          accountId,
          openingBalance: new Prisma.Decimal(0),
          calculatedClosingBalance: new Prisma.Decimal(0),
        },
        select: { id: true },
      });
    }
  }

  if (!accountBalance) {
    throw new FinancialPeriodError(
      "ACCOUNT_PERIOD_NOT_FOUND",
      "This account was not available in the selected month.",
    );
  }

  return period;
}

export async function recalculateMonthlyAccountBalance(
  transaction: Prisma.TransactionClient,
  userId: string,
  periodId: string,
  accountId: string,
) {
  const [balance, transactionTotals, transferIn, transferOut] =
    await Promise.all([
      transaction.monthlyAccountBalance.findFirst({
        where: { userId, periodId, accountId },
      }),
      transaction.transaction.groupBy({
        by: ["type"],
        where: { userId, periodId, accountId },
        _sum: { amount: true },
      }),
      transaction.transfer.aggregate({
        where: { userId, periodId, toAccountId: accountId },
        _sum: { amount: true },
      }),
      transaction.transfer.aggregate({
        where: { userId, periodId, fromAccountId: accountId },
        _sum: { amount: true },
      }),
    ]);

  if (!balance) {
    throw new FinancialPeriodError(
      "ACCOUNT_PERIOD_NOT_FOUND",
      "This account has no balance record in the selected month.",
    );
  }

  const income =
    transactionTotals.find((total) => total.type === "INCOME")?._sum.amount ??
    new Prisma.Decimal(0);
  const expense =
    transactionTotals.find((total) => total.type === "EXPENSE")?._sum.amount ??
    new Prisma.Decimal(0);
  const calculatedClosingBalance = balance.openingBalance
    .plus(income)
    .minus(expense)
    .plus(transferIn._sum.amount ?? 0)
    .minus(transferOut._sum.amount ?? 0);

  await transaction.monthlyAccountBalance.update({
    where: { id: balance.id },
    data: { calculatedClosingBalance },
  });

  return calculatedClosingBalance;
}
