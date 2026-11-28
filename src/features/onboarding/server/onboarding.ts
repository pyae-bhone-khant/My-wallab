import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { requireSession } from "@/lib/auth/session";
import {
  DEFAULT_CATEGORIES,
  INITIAL_ACCOUNTS,
} from "@/lib/constants/finance";
import { prisma } from "@/lib/prisma/client";
import { interactiveTxDefaults } from "@/lib/prisma/transaction-options";
import { getYearMonthInAppTimeZone } from "@/lib/utils/date";
import type { OnboardingValues } from "@/lib/validations/onboarding";

export type OnboardingCreationResult =
  | { status: "created" }
  | { status: "already-complete" };

function hasPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

export async function getOnboardingStatus() {
  const session = await requireSession();
  const accountCount = await prisma.moneyAccount.count({
    where: { userId: session.user.id, isDefault: true },
  });

  return { isComplete: accountCount >= INITIAL_ACCOUNTS.length };
}

export async function createInitialFinancialSetup(
  values: OnboardingValues,
): Promise<OnboardingCreationResult> {
  const session = await requireSession();
  const userId = session.user.id;
  const { year, month } = getYearMonthInAppTimeZone();
  const balances = {
    cashBalance: new Prisma.Decimal(values.cashBalance),
    kbzPayBalance: new Prisma.Decimal(values.kbzPayBalance),
    ayaPayBalance: new Prisma.Decimal(values.ayaPayBalance),
  };

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(
        async (transaction) => {
          const existingDefaultAccountCount =
            await transaction.moneyAccount.count({
              where: { userId, isDefault: true },
            });

          if (existingDefaultAccountCount >= INITIAL_ACCOUNTS.length) {
            return { status: "already-complete" } as const;
          }

          const period = await transaction.monthlyPeriod.upsert({
            where: {
              userId_year_month: { userId, year, month },
            },
            create: { userId, year, month },
            update: {},
            select: { id: true },
          });

          const createdAccounts: Array<{
            id: string;
            name: string;
            openingBalance: Prisma.Decimal;
          }> = [];

          for (const account of INITIAL_ACCOUNTS) {
            const createdAccount = await transaction.moneyAccount.create({
              data: {
                userId,
                name: account.name,
                type: account.type,
                isDefault: true,
              },
              select: { id: true, name: true },
            });

            createdAccounts.push({
              ...createdAccount,
              openingBalance: balances[account.balanceField],
            });
          }

          await transaction.monthlyAccountBalance.createMany({
            data: createdAccounts.map((account) => ({
              userId,
              periodId: period.id,
              accountId: account.id,
              openingBalance: account.openingBalance,
              calculatedClosingBalance: account.openingBalance,
            })),
          });

          await transaction.category.createMany({
            data: DEFAULT_CATEGORIES.map((category) => ({
              userId,
              name: category.name,
              type: category.type,
              isDefault: true,
            })),
            skipDuplicates: true,
          });

          return { status: "created" } as const;
        },
        {
          ...interactiveTxDefaults,
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error) {
      if (hasPrismaErrorCode(error, "P2002")) {
        return { status: "already-complete" };
      }

      if (hasPrismaErrorCode(error, "P2034") && attempt < 2) {
        continue;
      }

      throw error;
    }
  }

  throw new Error("Unable to create the initial financial setup.");
}
