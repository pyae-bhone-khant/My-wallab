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

// Creates opening-balance rows for every active account in a freshly
// provisioned period, carrying forward each account's latest known closing
// balance, unless a post-confirmation edit requires recalculation.
async function provisionPeriodBalances(
  transaction: Prisma.TransactionClient,
  userId: string,
  periodId: string,
  year: number,
  month: number,
) {
  const [activeAccounts, priorBalances] = await Promise.all([
    transaction.moneyAccount.findMany({
      where: { userId, isActive: true },
      select: { id: true },
    }),
    transaction.monthlyAccountBalance.findMany({
      where: {
        userId,
        period: {
          OR: [{ year: { lt: year } }, { year, month: { lt: month } }],
        },
      },
      include: { period: { select: { year: true, month: true } } },
    }),
  ]);

  const latestClosingByAccount = new Map<string, Prisma.Decimal>();
  const latestYearMonthByAccount = new Map<string, number>();
  for (const balance of priorBalances) {
    const yearMonth = balance.period.year * 100 + balance.period.month;
    const previous = latestYearMonthByAccount.get(balance.accountId) ?? -1;
    if (yearMonth <= previous) continue;
    latestYearMonthByAccount.set(balance.accountId, yearMonth);
    latestClosingByAccount.set(
      balance.accountId,
      balance.needsReview
        ? balance.calculatedClosingBalance
        : (balance.confirmedClosingBalance ?? balance.calculatedClosingBalance),
    );
  }

  await Promise.all(
    activeAccounts.map((account) => {
      const opening =
        latestClosingByAccount.get(account.id) ?? new Prisma.Decimal(0);
      return transaction.monthlyAccountBalance.upsert({
        where: { periodId_accountId: { periodId, accountId: account.id } },
        create: {
          userId,
          periodId,
          accountId: account.id,
          openingBalance: opening,
          calculatedClosingBalance: opening,
        },
        update: {},
      });
    }),
  );
}

export async function requireEditableAccountPeriod(
  transaction: Prisma.TransactionClient,
  userId: string,
  accountId: string,
  date: Date,
) {
  const { year, month } = getYearMonthInAppTimeZone(date);
  let period = await transaction.monthlyPeriod.findUnique({
    where: { userId_year_month: { userId, year, month } },
    select: { id: true, status: true, year: true, month: true },
  });

  if (!period) {
    // Auto-provision the month and carry each account's latest closing
    // balance forward, so data moves with the calendar without requiring
    // a manual month close first.
    try {
      period = await transaction.monthlyPeriod.create({
        data: { userId, year, month },
        select: { id: true, status: true, year: true, month: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        // A concurrent request created the period first — reuse it.
        period = await transaction.monthlyPeriod.findUniqueOrThrow({
          where: { userId_year_month: { userId, year, month } },
          select: { id: true, status: true, year: true, month: true },
        });
      } else {
        throw error;
      }
    }

    await provisionPeriodBalances(transaction, userId, period.id, year, month);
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

async function recalculateAccountBalance(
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

  // Confirmed balances keep their confirmed closing; recompute the drift so
  // the confirmation check constraint stays valid and the closing panel can
  // flag the month for review.
  const confirmedClosingBalance = balance.confirmedClosingBalance;
  const adjustmentDifference =
    confirmedClosingBalance != null
      ? confirmedClosingBalance.minus(calculatedClosingBalance)
      : null;
  const closingChanged = !balance.calculatedClosingBalance.equals(
    calculatedClosingBalance,
  );

  await transaction.monthlyAccountBalance.update({
    where: { id: balance.id },
    data: {
      calculatedClosingBalance,
      adjustmentDifference,
      needsReview:
        confirmedClosingBalance != null && closingChanged
          ? true
          : balance.needsReview,
    },
  });

  return {
    calculatedClosingBalance,
    confirmedClosingBalance,
    needsReview:
      confirmedClosingBalance != null && closingChanged
        ? true
        : balance.needsReview,
  };
}

export async function recalculateMonthlyAccountBalance(
  transaction: Prisma.TransactionClient,
  userId: string,
  periodId: string,
  accountId: string,
) {
  const source = await transaction.monthlyAccountBalance.findFirst({
    where: { userId, periodId, accountId },
    include: { period: { select: { year: true, month: true } } },
  });

  if (!source) {
    throw new FinancialPeriodError(
      "ACCOUNT_PERIOD_NOT_FOUND",
      "This account has no balance record in the selected month.",
    );
  }

  const previousBalance = await recalculateAccountBalance(
    transaction,
    userId,
    periodId,
    accountId,
  );
  let carryForward =
    previousBalance.confirmedClosingBalance != null &&
    !previousBalance.needsReview
      ? previousBalance.confirmedClosingBalance
      : previousBalance.calculatedClosingBalance;

  const followingBalances = await transaction.monthlyAccountBalance.findMany({
    where: {
      userId,
      accountId,
      period: {
        OR: [
          { year: { gt: source.period.year } },
          {
            year: source.period.year,
            month: { gt: source.period.month },
          },
        ],
      },
    },
    include: { period: { select: { year: true, month: true } } },
    orderBy: [{ period: { year: "asc" } }, { period: { month: "asc" } }],
  });

  for (const balance of followingBalances) {
    if (!balance.openingBalance.equals(carryForward)) {
      await transaction.monthlyAccountBalance.update({
        where: { id: balance.id },
        data: { openingBalance: carryForward },
      });
    }

    const recalculated = await recalculateAccountBalance(
      transaction,
      userId,
      balance.periodId,
      accountId,
    );
    carryForward =
      recalculated.confirmedClosingBalance != null &&
      !recalculated.needsReview
        ? recalculated.confirmedClosingBalance
        : recalculated.calculatedClosingBalance;
  }

  return previousBalance.calculatedClosingBalance;
}
