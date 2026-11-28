import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { getSession } from "@/lib/auth/session";
import { INITIAL_ACCOUNTS } from "@/lib/constants/finance";
import { prisma } from "@/lib/prisma/client";
import { interactiveTxDefaults } from "@/lib/prisma/transaction-options";
import { getYearMonthInAppTimeZone } from "@/lib/utils/date";
import type { CreateAccountInput, UpdateAccountInput } from "@/lib/validations/accounts";

export type AccountServiceErrorCode =
  | "UNAUTHORIZED"
  | "ONBOARDING_REQUIRED"
  | "NOT_FOUND"
  | "NAME_CONFLICT"
  | "HAS_TRANSACTIONS"
  | "DEFAULT_ACCOUNT"
  | "PERIOD_CONFIRMED"
  | "NON_ZERO_BALANCE"
  | "HAS_HISTORY";

export class AccountServiceError extends Error {
  constructor(
    public readonly code: AccountServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AccountServiceError";
  }
}

async function getCurrentUserId() {
  const session = await getSession();
  if (!session) throw new AccountServiceError("UNAUTHORIZED", "Authentication is required.");
  return session.user.id;
}

async function requireCompletedOnboarding(userId: string) {
  const count = await prisma.moneyAccount.count({ where: { userId, isDefault: true } });
  if (count < INITIAL_ACCOUNTS.length)
    throw new AccountServiceError("ONBOARDING_REQUIRED", "Complete initial account setup first.");
}

function serializeAccount(account: {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { transactions: number; transfersFrom: number; transfersTo: number };
}) {
  return {
    id: account.id,
    name: account.name,
    type: account.type,
    isActive: account.isActive,
    isDefault: account.isDefault,
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
    transactionCount:
      (account._count?.transactions ?? 0) +
      (account._count?.transfersFrom ?? 0) +
      (account._count?.transfersTo ?? 0),
  };
}

const accountCountSelect = {
  _count: { select: { transactions: true, transfersFrom: true, transfersTo: true } },
} as const;

export async function listCurrentUserAccounts(includeInactive = false) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const accounts = await prisma.moneyAccount.findMany({
    where: { userId, ...(includeInactive ? {} : { isActive: true }) },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    include: accountCountSelect,
  });

  return accounts.map(serializeAccount);
}

export async function getCurrentUserAccount(accountId: string) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const account = await prisma.moneyAccount.findFirst({
    where: { id: accountId, userId },
    include: accountCountSelect,
  });

  if (!account) throw new AccountServiceError("NOT_FOUND", "Account was not found.");

  // Get current balance
  const latestBalance = await prisma.monthlyAccountBalance.findFirst({
    where: { userId, accountId },
    orderBy: [{ period: { year: "desc" } }, { period: { month: "desc" } }],
    include: { period: { select: { status: true } } },
  });

  let currentBalance = new Prisma.Decimal(0);
  if (latestBalance) {
    currentBalance =
      latestBalance.period.status === "CONFIRMED" && latestBalance.confirmedClosingBalance
        ? latestBalance.confirmedClosingBalance
        : latestBalance.calculatedClosingBalance;
  }

  return { ...serializeAccount(account), currentBalance: currentBalance.toFixed(2) };
}

export async function createCurrentUserAccount(input: CreateAccountInput) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const existing = await prisma.moneyAccount.findFirst({
    where: { userId, name: input.name },
  });

  if (existing)
    throw new AccountServiceError("NAME_CONFLICT", `An account named "${input.name}" already exists.`);

  const account = await prisma.$transaction(async (tx) => {
    const created = await tx.moneyAccount.create({
      data: { userId, name: input.name, type: input.type, isActive: true, isDefault: false },
      include: accountCountSelect,
    });

    // Provision the account in the current monthly period so it can be used
    // for transactions/transfers immediately. Opening balance starts at 0.
    const { year, month } = getYearMonthInAppTimeZone();
    const period = await tx.monthlyPeriod.upsert({
      where: { userId_year_month: { userId, year, month } },
      create: { userId, year, month },
      update: {},
      select: { id: true, status: true },
    });

    if (period.status !== "CONFIRMED") {
      await tx.monthlyAccountBalance.upsert({
        where: {
          periodId_accountId: { periodId: period.id, accountId: created.id },
        },
        create: {
          userId,
          periodId: period.id,
          accountId: created.id,
          openingBalance: new Prisma.Decimal(0),
          calculatedClosingBalance: new Prisma.Decimal(0),
        },
        update: {},
      });
    }

    return created;
  }, interactiveTxDefaults);

  return serializeAccount(account);
}

export async function updateCurrentUserAccount(accountId: string, input: UpdateAccountInput) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const existing = await prisma.moneyAccount.findFirst({
    where: { id: accountId, userId },
  });

  if (!existing) throw new AccountServiceError("NOT_FOUND", "Account was not found.");

  if (input.name && input.name !== existing.name) {
    const conflict = await prisma.moneyAccount.findFirst({
      where: { userId, name: input.name, id: { not: accountId } },
    });
    if (conflict)
      throw new AccountServiceError("NAME_CONFLICT", `An account named "${input.name}" already exists.`);
  }

  if (input.isActive === false && existing.isDefault) {
    throw new AccountServiceError("DEFAULT_ACCOUNT", "Default accounts cannot be deactivated.");
  }

  const account = await prisma.moneyAccount.update({
    where: { id: accountId },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.type ? { type: input.type } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: accountCountSelect,
  });

  return serializeAccount(account);
}

export async function deleteCurrentUserAccount(accountId: string) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const account = await prisma.moneyAccount.findFirst({
    where: { id: accountId, userId },
    include: { _count: { select: { transactions: true, transfersFrom: true, transfersTo: true } } },
  });

  if (!account) throw new AccountServiceError("NOT_FOUND", "Account was not found.");
  if (account.isDefault) throw new AccountServiceError("DEFAULT_ACCOUNT", "Default accounts cannot be deleted.");

  const hasActivity =
    account._count.transactions > 0 ||
    account._count.transfersFrom > 0 ||
    account._count.transfersTo > 0;

  if (hasActivity)
    throw new AccountServiceError("HAS_TRANSACTIONS", "Cannot delete an account with transaction history. Deactivate it instead.");

  await prisma.moneyAccount.delete({ where: { id: accountId } });
  return { id: accountId };
}
