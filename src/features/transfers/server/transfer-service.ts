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
import { formatAppDate, getExclusiveDateEnd, parseAppDate } from "@/lib/utils/date";
import type {
  CreateTransferInput,
  TransferListQuery,
  UpdateTransferInput,
} from "@/lib/validations/transfers";

// ─── Error types ────────────────────────────────────────────────────────────

export type TransferServiceErrorCode =
  | "UNAUTHORIZED"
  | "ONBOARDING_REQUIRED"
  | "NOT_FOUND"
  | "FROM_ACCOUNT_NOT_FOUND"
  | "TO_ACCOUNT_NOT_FOUND"
  | "FROM_ACCOUNT_INACTIVE"
  | "TO_ACCOUNT_INACTIVE"
  | "SAME_ACCOUNT"
  | "INSUFFICIENT_BALANCE"
  | FinancialPeriodErrorCode;

export class TransferServiceError extends Error {
  constructor(
    public readonly code: TransferServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "TransferServiceError";
  }
}

function mapFinancialPeriodError(error: FinancialPeriodError): never {
  throw new TransferServiceError(error.code, error.message);
}

// ─── Auth helpers ────────────────────────────────────────────────────────────

async function getCurrentUserId() {
  const session = await getSession();
  if (!session) {
    throw new TransferServiceError("UNAUTHORIZED", "Authentication is required.");
  }
  return session.user.id;
}

async function requireCompletedOnboarding(userId: string) {
  const count = await prisma.moneyAccount.count({
    where: { userId, isDefault: true },
  });
  if (count < INITIAL_ACCOUNTS.length) {
    throw new TransferServiceError(
      "ONBOARDING_REQUIRED",
      "Complete initial account setup first.",
    );
  }
}

// ─── Account validation ──────────────────────────────────────────────────────

async function requireBothAccounts(
  tx: Prisma.TransactionClient,
  userId: string,
  fromAccountId: string,
  toAccountId: string,
) {
  if (fromAccountId === toAccountId) {
    throw new TransferServiceError(
      "SAME_ACCOUNT",
      "Source and destination accounts must be different.",
    );
  }

  const [from, to] = await Promise.all([
    tx.moneyAccount.findFirst({
      where: { id: fromAccountId, userId },
      select: { id: true, isActive: true },
    }),
    tx.moneyAccount.findFirst({
      where: { id: toAccountId, userId },
      select: { id: true, isActive: true },
    }),
  ]);

  if (!from) {
    throw new TransferServiceError(
      "FROM_ACCOUNT_NOT_FOUND",
      "Source account was not found.",
    );
  }
  if (!from.isActive) {
    throw new TransferServiceError(
      "FROM_ACCOUNT_INACTIVE",
      "Reactivate the source account before creating a transfer.",
    );
  }
  if (!to) {
    throw new TransferServiceError(
      "TO_ACCOUNT_NOT_FOUND",
      "Destination account was not found.",
    );
  }
  if (!to.isActive) {
    throw new TransferServiceError(
      "TO_ACCOUNT_INACTIVE",
      "Reactivate the destination account before creating a transfer.",
    );
  }
}

// ─── Serialization ───────────────────────────────────────────────────────────

function serializeTransfer(transfer: {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  periodId: string;
  amount: Prisma.Decimal;
  note: string | null;
  date: Date;
  createdAt: Date;
  updatedAt: Date;
  fromAccount: { id: string; name: string };
  toAccount: { id: string; name: string };
  period: { year: number; month: number };
}) {
  return {
    id: transfer.id,
    fromAccountId: transfer.fromAccountId,
    toAccountId: transfer.toAccountId,
    periodId: transfer.periodId,
    amount: transfer.amount.toFixed(2),
    note: transfer.note,
    date: formatAppDate(transfer.date),
    fromAccount: transfer.fromAccount,
    toAccount: transfer.toAccount,
    period: transfer.period,
    createdAt: transfer.createdAt.toISOString(),
    updatedAt: transfer.updatedAt.toISOString(),
  };
}

const transferRelations = {
  fromAccount: { select: { id: true, name: true } },
  toAccount: { select: { id: true, name: true } },
  period: { select: { year: true, month: true } },
} satisfies Prisma.TransferInclude;

// ─── Service functions ───────────────────────────────────────────────────────

export async function listCurrentUserTransfers(query: TransferListQuery) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const where: Prisma.TransferWhereInput = {
    userId,
    ...(query.accountId
      ? {
          OR: [
            { fromAccountId: query.accountId },
            { toAccountId: query.accountId },
          ],
        }
      : {}),
    ...(query.from || query.to
      ? {
          date: {
            ...(query.from ? { gte: parseAppDate(query.from) } : {}),
            ...(query.to
              ? { lt: getExclusiveDateEnd(query.to) }
              : {}),
          },
        }
      : {}),
  };

  const [transfers, total] = await Promise.all([
    prisma.transfer.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: transferRelations,
    }),
    prisma.transfer.count({ where }),
  ]);

  return {
    transfers: transfers.map(serializeTransfer),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getCurrentUserTransfer(transferId: string) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const transfer = await prisma.transfer.findFirst({
    where: { id: transferId, userId },
    include: transferRelations,
  });

  if (!transfer) {
    throw new TransferServiceError("NOT_FOUND", "Transfer was not found.");
  }

  return serializeTransfer(transfer);
}

export async function createCurrentUserTransfer(input: CreateTransferInput) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  try {
    return await prisma.$transaction(
      async (tx) => {
        await requireBothAccounts(tx, userId, input.fromAccountId, input.toAccountId);

        const date = parseAppDate(input.date);

        // Both accounts must have an open period for this date
        const [fromPeriod, toPeriod] = await Promise.all([
          requireEditableAccountPeriod(tx, userId, input.fromAccountId, date).catch(
            mapFinancialPeriodError,
          ),
          requireEditableAccountPeriod(tx, userId, input.toAccountId, date).catch(
            mapFinancialPeriodError,
          ),
        ]);

        // ── Insufficient balance check ────────────────────────────────────────
        // Calculate current balance of the fromAccount in its period
        const [fromBalance, fromTxTotals, fromTransferIn, fromTransferOut] =
          await Promise.all([
            tx.monthlyAccountBalance.findFirst({
              where: { userId, periodId: fromPeriod.id, accountId: input.fromAccountId },
              select: { openingBalance: true },
            }),
            tx.transaction.groupBy({
              by: ["type"],
              where: { userId, periodId: fromPeriod.id, accountId: input.fromAccountId },
              _sum: { amount: true },
            }),
            tx.transfer.aggregate({
              where: { userId, periodId: fromPeriod.id, toAccountId: input.fromAccountId },
              _sum: { amount: true },
            }),
            tx.transfer.aggregate({
              where: { userId, periodId: fromPeriod.id, fromAccountId: input.fromAccountId },
              _sum: { amount: true },
            }),
          ]);

        if (fromBalance) {
          const income =
            fromTxTotals.find((t) => t.type === "INCOME")?._sum.amount ??
            new Prisma.Decimal(0);
          const expense =
            fromTxTotals.find((t) => t.type === "EXPENSE")?._sum.amount ??
            new Prisma.Decimal(0);
          const currentFromBalance = fromBalance.openingBalance
            .plus(income)
            .minus(expense)
            .plus(fromTransferIn._sum.amount ?? 0)
            .minus(fromTransferOut._sum.amount ?? 0);

          if (new Prisma.Decimal(input.amount).greaterThan(currentFromBalance)) {
            throw new TransferServiceError(
              "INSUFFICIENT_BALANCE",
              `Insufficient balance. Available: ${currentFromBalance.toFixed(2)} MMK.`,
            );
          }
        }

        // Both accounts must be in the same monthly period
        // (a transfer crosses months only if explicitly supported — block it for safety)
        if (fromPeriod.id !== toPeriod.id) {
          throw new TransferServiceError(
            "PERIOD_NOT_FOUND",
            "Both accounts must belong to the same monthly period for a transfer.",
          );
        }

        const transfer = await tx.transfer.create({
          data: {
            userId,
            fromAccountId: input.fromAccountId,
            toAccountId: input.toAccountId,
            periodId: fromPeriod.id,
            amount: new Prisma.Decimal(input.amount),
            note: input.note ?? null,
            date,
          },
          include: transferRelations,
        });

        // Recalculate both account balances atomically
        await Promise.all([
          recalculateMonthlyAccountBalance(
            tx,
            userId,
            fromPeriod.id,
            input.fromAccountId,
          ),
          recalculateMonthlyAccountBalance(
            tx,
            userId,
            toPeriod.id,
            input.toAccountId,
          ),
        ]);

        return serializeTransfer(transfer);
      },
      { ...interactiveTxDefaults, isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof TransferServiceError) throw error;
    if (error instanceof FinancialPeriodError) mapFinancialPeriodError(error);
    throw error;
  }
}

export async function updateCurrentUserTransfer(
  transferId: string,
  input: UpdateTransferInput,
) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  try {
    return await prisma.$transaction(
      async (tx) => {
        const existing = await tx.transfer.findFirst({
          where: { id: transferId, userId },
        });

        if (!existing) {
          throw new TransferServiceError("NOT_FOUND", "Transfer was not found.");
        }

        const fromAccountId = input.fromAccountId ?? existing.fromAccountId;
        const toAccountId = input.toAccountId ?? existing.toAccountId;
        const date = input.date ? parseAppDate(input.date) : existing.date;

        if (fromAccountId === toAccountId) {
          throw new TransferServiceError(
            "SAME_ACCOUNT",
            "Source and destination accounts must be different.",
          );
        }

        await requireBothAccounts(tx, userId, fromAccountId, toAccountId);

        // Validate periods for the new date/accounts
        const [fromPeriod, toPeriod] = await Promise.all([
          requireEditableAccountPeriod(tx, userId, fromAccountId, date).catch(
            mapFinancialPeriodError,
          ),
          requireEditableAccountPeriod(tx, userId, toAccountId, date).catch(
            mapFinancialPeriodError,
          ),
        ]);

        if (fromPeriod.id !== toPeriod.id) {
          throw new TransferServiceError(
            "PERIOD_NOT_FOUND",
            "Both accounts must belong to the same monthly period for a transfer.",
          );
        }

        // Also ensure the original period is still editable (for recalculation)
        const origFromPeriod = await requireEditableAccountPeriod(
          tx,
          userId,
          existing.fromAccountId,
          existing.date,
        ).catch(mapFinancialPeriodError);

        const updated = await tx.transfer.update({
          where: { id: transferId },
          data: {
            fromAccountId,
            toAccountId,
            periodId: fromPeriod.id,
            amount: input.amount ? new Prisma.Decimal(input.amount) : undefined,
            note: input.note !== undefined ? (input.note ?? null) : undefined,
            date,
          },
          include: transferRelations,
        });

        // Collect all unique period+account combinations that need recalculation
        const toRecalculate = new Map<string, [string, string]>([
          [`${origFromPeriod.id}:${existing.fromAccountId}`, [origFromPeriod.id, existing.fromAccountId]],
          [`${origFromPeriod.id}:${existing.toAccountId}`, [origFromPeriod.id, existing.toAccountId]],
          [`${fromPeriod.id}:${fromAccountId}`, [fromPeriod.id, fromAccountId]],
          [`${toPeriod.id}:${toAccountId}`, [toPeriod.id, toAccountId]],
        ]);

        await Promise.all(
          [...toRecalculate.values()].map(([periodId, accountId]) =>
            recalculateMonthlyAccountBalance(tx, userId, periodId, accountId),
          ),
        );

        return serializeTransfer(updated);
      },
      { ...interactiveTxDefaults, isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof TransferServiceError) throw error;
    if (error instanceof FinancialPeriodError) mapFinancialPeriodError(error);
    throw error;
  }
}

export async function deleteCurrentUserTransfer(transferId: string) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  try {
    return await prisma.$transaction(
      async (tx) => {
        const existing = await tx.transfer.findFirst({
          where: { id: transferId, userId },
        });

        if (!existing) {
          throw new TransferServiceError("NOT_FOUND", "Transfer was not found.");
        }

        // Both affected accounts must be in an open period
        await Promise.all([
          requireEditableAccountPeriod(
            tx,
            userId,
            existing.fromAccountId,
            existing.date,
          ).catch(mapFinancialPeriodError),
          requireEditableAccountPeriod(
            tx,
            userId,
            existing.toAccountId,
            existing.date,
          ).catch(mapFinancialPeriodError),
        ]);

        await tx.transfer.delete({ where: { id: transferId } });

        // Recalculate both sides after deletion
        await Promise.all([
          recalculateMonthlyAccountBalance(
            tx,
            userId,
            existing.periodId,
            existing.fromAccountId,
          ),
          recalculateMonthlyAccountBalance(
            tx,
            userId,
            existing.periodId,
            existing.toAccountId,
          ),
        ]);

        return { id: transferId };
      },
      { ...interactiveTxDefaults, isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof TransferServiceError) throw error;
    if (error instanceof FinancialPeriodError) mapFinancialPeriodError(error);
    throw error;
  }
}
