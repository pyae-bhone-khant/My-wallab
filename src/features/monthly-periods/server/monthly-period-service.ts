import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { recalculateMonthlyAccountBalance } from "@/features/monthly-periods/server/balance-service";
import { getSession } from "@/lib/auth/session";
import { INITIAL_ACCOUNTS } from "@/lib/constants/finance";
import { prisma } from "@/lib/prisma/client";
import { interactiveTxDefaults } from "@/lib/prisma/transaction-options";
import { getYearMonthInAppTimeZone } from "@/lib/utils/date";
import type { ReopenPeriodInput } from "@/lib/validations/monthly-periods";

// ─── Error types ─────────────────────────────────────────────────────────────

export type PeriodServiceErrorCode =
  | "UNAUTHORIZED"
  | "ONBOARDING_REQUIRED"
  | "PERIOD_NOT_FOUND"
  | "PERIOD_ALREADY_CONFIRMED"
  | "PERIOD_NOT_CONFIRMED"
  | "ACCOUNT_NOT_FOUND";

export class PeriodServiceError extends Error {
  constructor(
    public readonly code: PeriodServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PeriodServiceError";
  }
}

// ─── Auth helpers ─────────────────────────────────────────────────────────────

async function getCurrentUserId() {
  const session = await getSession();
  if (!session) throw new PeriodServiceError("UNAUTHORIZED", "Authentication is required.");
  return session.user.id;
}

async function requireCompletedOnboarding(userId: string) {
  const count = await prisma.moneyAccount.count({ where: { userId, isDefault: true } });
  if (count < INITIAL_ACCOUNTS.length)
    throw new PeriodServiceError("ONBOARDING_REQUIRED", "Complete initial account setup first.");
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function serializePeriod(period: {
  id: string;
  year: number;
  month: number;
  status: string;
  confirmedAt: Date | null;
  reopenedAt: Date | null;
  reopenReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  accountBalances: {
    id: string;
    accountId: string;
    openingBalance: Prisma.Decimal;
    calculatedClosingBalance: Prisma.Decimal;
    confirmedClosingBalance: Prisma.Decimal | null;
    adjustmentDifference: Prisma.Decimal | null;
    needsReview: boolean;
    confirmedAt: Date | null;
    account: { id: string; name: string; type: string };
  }[];
}) {
  return {
    id: period.id,
    year: period.year,
    month: period.month,
    status: period.status,
    confirmedAt: period.confirmedAt?.toISOString() ?? null,
    reopenedAt: period.reopenedAt?.toISOString() ?? null,
    reopenReason: period.reopenReason,
    createdAt: period.createdAt.toISOString(),
    updatedAt: period.updatedAt.toISOString(),
    accountBalances: period.accountBalances.map((ab) => ({
      id: ab.id,
      accountId: ab.accountId,
      account: ab.account,
      openingBalance: ab.openingBalance.toFixed(2),
      calculatedClosingBalance: ab.calculatedClosingBalance.toFixed(2),
      confirmedClosingBalance: ab.confirmedClosingBalance?.toFixed(2) ?? null,
      adjustmentDifference: ab.adjustmentDifference?.toFixed(2) ?? null,
      needsReview: ab.needsReview,
      confirmedAt: ab.confirmedAt?.toISOString() ?? null,
    })),
  };
}

const periodInclude = {
  accountBalances: {
    include: {
      account: { select: { id: true, name: true, type: true } },
    },
    orderBy: { account: { createdAt: "asc" as const } },
  },
} satisfies Prisma.MonthlyPeriodInclude;

// ─── Service functions ────────────────────────────────────────────────────────

export async function listCurrentUserPeriods() {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const periods = await prisma.monthlyPeriod.findMany({
    where: { userId },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    include: periodInclude,
  });

  return { periods: periods.map(serializePeriod) };
}

export async function getCurrentUserPeriod(periodId: string) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const period = await prisma.monthlyPeriod.findFirst({
    where: { id: periodId, userId },
    include: periodInclude,
  });

  if (!period) throw new PeriodServiceError("PERIOD_NOT_FOUND", "Monthly period not found.");

  return serializePeriod(period);
}

export async function getCurrentMonthPeriod() {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const { year, month } = getYearMonthInAppTimeZone();

  const period = await prisma.monthlyPeriod.findUnique({
    where: { userId_year_month: { userId, year, month } },
    include: periodInclude,
  });

  if (!period) return null;

  return serializePeriod(period);
}

export async function confirmCurrentUserPeriod(periodId: string) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  return await prisma.$transaction(
    async (tx) => {
      const period = await tx.monthlyPeriod.findFirst({
        where: { id: periodId, userId },
        include: periodInclude,
      });

      if (!period) throw new PeriodServiceError("PERIOD_NOT_FOUND", "Monthly period not found.");
      if (period.status === "CONFIRMED")
        throw new PeriodServiceError("PERIOD_ALREADY_CONFIRMED", "This period is already confirmed.");

      const periodBalances = await tx.monthlyAccountBalance.findMany({
        where: { periodId, userId },
        select: { accountId: true },
      });

      for (const balance of periodBalances) {
        await recalculateMonthlyAccountBalance(
          tx,
          userId,
          periodId,
          balance.accountId,
        );
      }

      const balancesToConfirm = await tx.monthlyAccountBalance.findMany({
        where: { periodId, userId },
      });
      const confirmedAt = new Date();
      await Promise.all(
        balancesToConfirm.map((balance) =>
          tx.monthlyAccountBalance.update({
            where: { id: balance.id },
            data: {
              confirmedClosingBalance: balance.calculatedClosingBalance,
              adjustmentDifference: new Prisma.Decimal(0),
              confirmedAt,
              needsReview: false,
            },
          }),
        ),
      );

      // Mark the period CONFIRMED
      const confirmed = await tx.monthlyPeriod.update({
        where: { id: periodId },
        data: {
          status: "CONFIRMED",
          confirmedAt,
        },
        include: periodInclude,
      });

      // ── Carry-forward: open next month's period for each active account ────
      const nextDate = new Date(period.year, period.month, 1); // period.month is 1-based
      const nextYear = nextDate.getFullYear();
      const nextMonth = nextDate.getMonth() + 1;

      const activeAccounts = await tx.moneyAccount.findMany({
        where: { userId, isActive: true },
        select: { id: true },
      });

      // Create next period if it doesn't exist
      let nextPeriod = await tx.monthlyPeriod.findUnique({
        where: { userId_year_month: { userId, year: nextYear, month: nextMonth } },
      });

      if (!nextPeriod) {
        nextPeriod = await tx.monthlyPeriod.create({
          data: { userId, year: nextYear, month: nextMonth, status: "OPEN" },
        });
      }

      // Ensure next month's active accounts exist before propagating balances.
      const confirmedBalances = await tx.monthlyAccountBalance.findMany({
        where: { periodId, userId },
        select: { accountId: true, confirmedClosingBalance: true },
      });
      const confirmedBalanceByAccount = new Map(
        confirmedBalances.map((balance) => [
          balance.accountId,
          balance.confirmedClosingBalance ?? new Prisma.Decimal(0),
        ]),
      );

      for (const account of activeAccounts) {
        const opening =
          confirmedBalanceByAccount.get(account.id) ?? new Prisma.Decimal(0);
        await tx.monthlyAccountBalance.upsert({
          where: {
            periodId_accountId: {
              periodId: nextPeriod.id,
              accountId: account.id,
            },
          },
          create: {
            userId,
            periodId: nextPeriod.id,
            accountId: account.id,
            openingBalance: opening,
            calculatedClosingBalance: opening,
          },
          update: {},
        });
      }

      for (const balance of confirmedBalances) {
        await recalculateMonthlyAccountBalance(
          tx,
          userId,
          periodId,
          balance.accountId,
        );
      }

      return serializePeriod(confirmed);
    },
    { ...interactiveTxDefaults, isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function reopenCurrentUserPeriod(
  periodId: string,
  input: ReopenPeriodInput,
) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  return await prisma.$transaction(
    async (tx) => {
      const period = await tx.monthlyPeriod.findFirst({
        where: { id: periodId, userId },
        include: periodInclude,
      });

      if (!period) throw new PeriodServiceError("PERIOD_NOT_FOUND", "Monthly period not found.");
      if (period.status !== "CONFIRMED")
        throw new PeriodServiceError("PERIOD_NOT_CONFIRMED", "Only confirmed periods can be reopened.");

      await tx.monthlyPeriod.update({
        where: { id: periodId },
        data: {
          status: "OPEN",
          reopenedAt: new Date(),
          reopenReason: input.reason,
          confirmedAt: null,
        },
        include: periodInclude,
      });

      // Clear confirmed balances for this period + mark subsequent periods needsReview
      await tx.monthlyAccountBalance.updateMany({
        where: { periodId, userId },
        data: {
          confirmedClosingBalance: null,
          adjustmentDifference: null,
          confirmedAt: null,
          needsReview: false,
        },
      });

      // Find and mark subsequent open/pending periods as needsReview
      const subsequentPeriods = await tx.monthlyPeriod.findMany({
        where: {
          userId,
          status: { in: ["OPEN", "PENDING_REVIEW"] },
          OR: [
            { year: { gt: period.year } },
            { year: period.year, month: { gt: period.month } },
          ],
        },
        select: { id: true },
      });

      if (subsequentPeriods.length > 0) {
        await tx.monthlyAccountBalance.updateMany({
          where: {
            userId,
            periodId: { in: subsequentPeriods.map((p) => p.id) },
          },
          data: { needsReview: true },
        });
      }

      for (const balance of period.accountBalances) {
        await recalculateMonthlyAccountBalance(
          tx,
          userId,
          periodId,
          balance.accountId,
        );
      }

      const refreshedPeriod = await tx.monthlyPeriod.findUniqueOrThrow({
        where: { id: periodId },
        include: periodInclude,
      });

      return serializePeriod(refreshedPeriod);
    },
    { ...interactiveTxDefaults, isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
