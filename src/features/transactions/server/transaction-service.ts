import "server-only";

import { Prisma } from "@/generated/prisma/client";
import {
  FinancialPeriodError,
  recalculateMonthlyAccountBalance,
  requireEditableAccountPeriod,
  type FinancialPeriodErrorCode,
} from "@/features/monthly-periods/server/balance-service";
import { getSession } from "@/lib/auth/session";
import { INITIAL_ACCOUNTS } from "@/lib/constants/finance";
import { prisma } from "@/lib/prisma/client";
import { interactiveTxDefaults } from "@/lib/prisma/transaction-options";
import {
  formatAppDate,
  getExclusiveDateEnd,
  parseAppDate,
} from "@/lib/utils/date";
import type {
  CreateTransactionInput,
  OfflineTransactionItem,
  TransactionListQuery,
  UpdateTransactionInput,
} from "@/lib/validations/transactions";

export type TransactionServiceErrorCode =
  | "UNAUTHORIZED"
  | "ONBOARDING_REQUIRED"
  | "NOT_FOUND"
  | "ACCOUNT_NOT_FOUND"
  | "ACCOUNT_INACTIVE"
  | "CATEGORY_NOT_FOUND"
  | "CATEGORY_TYPE_MISMATCH"
  | FinancialPeriodErrorCode;

export class TransactionServiceError extends Error {
  constructor(
    public readonly code: TransactionServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "TransactionServiceError";
  }
}

function mapFinancialPeriodError(error: FinancialPeriodError): never {
  throw new TransactionServiceError(error.code, error.message);
}

async function getCurrentUserId() {
  const session = await getSession();

  if (!session) {
    throw new TransactionServiceError(
      "UNAUTHORIZED",
      "Authentication is required.",
    );
  }

  return session.user.id;
}

async function requireCompletedOnboarding(userId: string) {
  const defaultAccountCount = await prisma.moneyAccount.count({
    where: { userId, isDefault: true },
  });

  if (defaultAccountCount < INITIAL_ACCOUNTS.length) {
    throw new TransactionServiceError(
      "ONBOARDING_REQUIRED",
      "Complete initial account setup first.",
    );
  }
}

async function requireAccountAndCategory(
  transaction: Prisma.TransactionClient,
  userId: string,
  accountId: string,
  categoryId: string,
  type: "INCOME" | "EXPENSE",
) {
  const [account, category] = await Promise.all([
    transaction.moneyAccount.findFirst({
      where: { id: accountId, userId },
      select: { id: true, isActive: true },
    }),
    transaction.category.findFirst({
      where: { id: categoryId, userId },
      select: { id: true, type: true },
    }),
  ]);

  if (!account) {
    throw new TransactionServiceError(
      "ACCOUNT_NOT_FOUND",
      "Account was not found.",
    );
  }

  if (!account.isActive) {
    throw new TransactionServiceError(
      "ACCOUNT_INACTIVE",
      "Reactivate the account before recording activity.",
    );
  }

  if (!category) {
    throw new TransactionServiceError(
      "CATEGORY_NOT_FOUND",
      "Category was not found.",
    );
  }

  if (category.type !== type) {
    throw new TransactionServiceError(
      "CATEGORY_TYPE_MISMATCH",
      `Select an ${type.toLowerCase()} category for this transaction.`,
    );
  }
}

function serializeTransaction(transaction: {
  id: string;
  clientId: string | null;
  accountId: string;
  categoryId: string;
  periodId: string;
  type: "INCOME" | "EXPENSE";
  amount: Prisma.Decimal;
  reason: string;
  date: Date;
  createdAt: Date;
  updatedAt: Date;
  account: { id: string; name: string };
  category: { id: string; name: string };
  period: { year: number; month: number };
}) {
  return {
    id: transaction.id,
    clientId: transaction.clientId,
    accountId: transaction.accountId,
    categoryId: transaction.categoryId,
    periodId: transaction.periodId,
    type: transaction.type,
    amount: transaction.amount.toFixed(2),
    reason: transaction.reason,
    date: formatAppDate(transaction.date),
    account: transaction.account,
    category: transaction.category,
    period: transaction.period,
    createdAt: transaction.createdAt.toISOString(),
    updatedAt: transaction.updatedAt.toISOString(),
  };
}

const transactionRelations = {
  account: { select: { id: true, name: true } },
  category: { select: { id: true, name: true } },
  period: { select: { year: true, month: true } },
} satisfies Prisma.TransactionInclude;

export async function listCurrentUserTransactions(query: TransactionListQuery) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const where: Prisma.TransactionWhereInput = {
    userId,
    ...(query.accountId ? { accountId: query.accountId } : {}),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.search
      ? { reason: { contains: query.search, mode: "insensitive" } }
      : {}),
    ...(query.from || query.to
      ? {
          date: {
            ...(query.from ? { gte: parseAppDate(query.from) } : {}),
            ...(query.to ? { lt: getExclusiveDateEnd(query.to) } : {}),
          },
        }
      : {}),
  };
  const skip = (query.page - 1) * query.pageSize;

  const [total, transactions] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      include: transactionRelations,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip,
      take: query.pageSize,
    }),
  ]);

  return {
    transactions: transactions.map(serializeTransaction),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getCurrentUserTransaction(transactionId: string) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const transaction = await prisma.transaction.findFirst({
    where: { id: transactionId, userId },
    include: transactionRelations,
  });

  if (!transaction) {
    throw new TransactionServiceError(
      "NOT_FOUND",
      "Transaction was not found.",
    );
  }

  return serializeTransaction(transaction);
}

type CreateTransactionResult = {
  transaction: ReturnType<typeof serializeTransaction>;
  created: boolean;
};

// Idempotent create keyed on (userId, clientId): replaying the same
// client-generated ID returns the existing row instead of duplicating it,
// which is what makes offline queue retries safe.
async function upsertTransactionForUser(
  userId: string,
  input: CreateTransactionInput,
): Promise<CreateTransactionResult> {
  const date = parseAppDate(input.date);
  const amount = new Prisma.Decimal(input.amount);
  const clientId = input.clientId ?? null;

  try {
    return await prisma.$transaction(
      async (databaseTransaction) => {
        if (clientId) {
          const existing = await databaseTransaction.transaction.findFirst({
            where: { userId, clientId },
            include: transactionRelations,
          });

          if (existing) {
            return {
              transaction: serializeTransaction(existing),
              created: false,
            };
          }
        }

        await requireAccountAndCategory(
          databaseTransaction,
          userId,
          input.accountId,
          input.categoryId,
          input.type,
        );

        let period;

        try {
          period = await requireEditableAccountPeriod(
            databaseTransaction,
            userId,
            input.accountId,
            date,
          );
        } catch (error) {
          if (error instanceof FinancialPeriodError) {
            mapFinancialPeriodError(error);
          }
          throw error;
        }

        const createdTransaction =
          await databaseTransaction.transaction.create({
            data: {
              userId,
              clientId,
              accountId: input.accountId,
              categoryId: input.categoryId,
              periodId: period.id,
              type: input.type,
              amount,
              reason: input.reason,
              date,
            },
            include: transactionRelations,
          });

        await recalculateMonthlyAccountBalance(
          databaseTransaction,
          userId,
          period.id,
          input.accountId,
        );

        return {
          transaction: serializeTransaction(createdTransaction),
          created: true,
        };
      },
      { ...interactiveTxDefaults, isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      clientId &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      // A concurrent request inserted the same clientId first — treat as a
      // duplicate rather than a failure.
      const existing = await prisma.transaction.findFirst({
        where: { userId, clientId },
        include: transactionRelations,
      });

      if (existing) {
        return {
          transaction: serializeTransaction(existing),
          created: false,
        };
      }
    }

    if (error instanceof TransactionServiceError) {
      throw error;
    }

    if (error instanceof FinancialPeriodError) {
      mapFinancialPeriodError(error);
    }

    throw error;
  }
}

export async function createCurrentUserTransaction(
  input: CreateTransactionInput,
) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);
  const { transaction } = await upsertTransactionForUser(userId, input);
  return transaction;
}

export type SyncTransactionItemResult =
  | {
      clientId: string;
      status: "created" | "duplicate";
      transaction: ReturnType<typeof serializeTransaction>;
    }
  | {
      clientId: string;
      status: "rejected";
      code: TransactionServiceErrorCode;
      error: string;
    };

// Applies a batch of offline-queued transactions independently: each item is
// validated and written in its own transaction so one rejection (e.g. a
// confirmed period) never blocks or loses the rest of the queue.
export async function syncCurrentUserTransactions(
  items: OfflineTransactionItem[],
) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const results: SyncTransactionItemResult[] = [];

  for (const item of items) {
    try {
      const { transaction, created } = await upsertTransactionForUser(
        userId,
        item,
      );
      results.push({
        clientId: item.clientId,
        status: created ? "created" : "duplicate",
        transaction,
      });
    } catch (error) {
      if (error instanceof TransactionServiceError) {
        results.push({
          clientId: item.clientId,
          status: "rejected",
          code: error.code,
          error: error.message,
        });
      } else {
        throw error;
      }
    }
  }

  return { results };
}

export async function updateCurrentUserTransaction(
  transactionId: string,
  input: UpdateTransactionInput,
) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  try {
    return await prisma.$transaction(
      async (databaseTransaction) => {
        const existing = await databaseTransaction.transaction.findFirst({
          where: { id: transactionId, userId },
        });

        if (!existing) {
          throw new TransactionServiceError(
            "NOT_FOUND",
            "Transaction was not found.",
          );
        }

        const sourcePeriod = await requireEditableAccountPeriod(
          databaseTransaction,
          userId,
          existing.accountId,
          existing.date,
        );
        const accountId = input.accountId ?? existing.accountId;
        const categoryId = input.categoryId ?? existing.categoryId;
        const type = input.type ?? existing.type;
        const date = input.date ? parseAppDate(input.date) : existing.date;

        await requireAccountAndCategory(
          databaseTransaction,
          userId,
          accountId,
          categoryId,
          type,
        );
        const targetPeriod = await requireEditableAccountPeriod(
          databaseTransaction,
          userId,
          accountId,
          date,
        );

        const updatedTransaction =
          await databaseTransaction.transaction.update({
            where: { id: transactionId },
            data: {
              ...(input.accountId ? { accountId: input.accountId } : {}),
              ...(input.categoryId ? { categoryId: input.categoryId } : {}),
              ...(input.type ? { type: input.type } : {}),
              ...(input.amount
                ? { amount: new Prisma.Decimal(input.amount) }
                : {}),
              ...(input.reason ? { reason: input.reason } : {}),
              ...(input.date ? { date } : {}),
              periodId: targetPeriod.id,
            },
            include: transactionRelations,
          });

        const balancesToUpdate = new Map<string, [string, string]>([
          [
            `${sourcePeriod.id}:${existing.accountId}`,
            [sourcePeriod.id, existing.accountId],
          ],
          [
            `${targetPeriod.id}:${accountId}`,
            [targetPeriod.id, accountId],
          ],
        ]);

        for (const [periodId, balanceAccountId] of balancesToUpdate.values()) {
          await recalculateMonthlyAccountBalance(
            databaseTransaction,
            userId,
            periodId,
            balanceAccountId,
          );
        }

        return serializeTransaction(updatedTransaction);
      },
      { ...interactiveTxDefaults, isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof TransactionServiceError) {
      throw error;
    }

    if (error instanceof FinancialPeriodError) {
      mapFinancialPeriodError(error);
    }

    throw error;
  }
}

export async function deleteCurrentUserTransaction(transactionId: string) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  try {
    return await prisma.$transaction(
      async (databaseTransaction) => {
        const existing = await databaseTransaction.transaction.findFirst({
          where: { id: transactionId, userId },
        });

        if (!existing) {
          throw new TransactionServiceError(
            "NOT_FOUND",
            "Transaction was not found.",
          );
        }

        const period = await requireEditableAccountPeriod(
          databaseTransaction,
          userId,
          existing.accountId,
          existing.date,
        );

        await databaseTransaction.transaction.delete({
          where: { id: transactionId },
        });
        await recalculateMonthlyAccountBalance(
          databaseTransaction,
          userId,
          period.id,
          existing.accountId,
        );

        return { id: transactionId };
      },
      { ...interactiveTxDefaults, isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof TransactionServiceError) {
      throw error;
    }

    if (error instanceof FinancialPeriodError) {
      mapFinancialPeriodError(error);
    }

    throw error;
  }
}
