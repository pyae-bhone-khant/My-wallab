import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { getSession } from "@/lib/auth/session";
import { INITIAL_ACCOUNTS } from "@/lib/constants/finance";
import { prisma } from "@/lib/prisma/client";
import { interactiveTxDefaults } from "@/lib/prisma/transaction-options";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "@/lib/validations/categories";

export type CategoryServiceErrorCode =
  | "UNAUTHORIZED"
  | "ONBOARDING_REQUIRED"
  | "NOT_FOUND"
  | "NAME_CONFLICT"
  | "DEFAULT_CATEGORY"
  | "HAS_HISTORY";

export class CategoryServiceError extends Error {
  constructor(
    public readonly code: CategoryServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CategoryServiceError";
  }
}

function hasPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

async function getCurrentUserId() {
  const session = await getSession();

  if (!session) {
    throw new CategoryServiceError(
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
    throw new CategoryServiceError(
      "ONBOARDING_REQUIRED",
      "Complete initial account setup first.",
    );
  }
}

function serializeCategory(category: {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  monthlyBudget: Prisma.Decimal | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: category.id,
    name: category.name,
    type: category.type,
    monthlyBudget: category.monthlyBudget?.toFixed(2) ?? null,
    isDefault: category.isDefault,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

export async function listCurrentUserCategories(type?: "INCOME" | "EXPENSE") {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  const categories = await prisma.category.findMany({
    where: { userId, ...(type ? { type } : {}) },
    orderBy: [{ type: "asc" }, { isDefault: "desc" }, { name: "asc" }],
  });

  return categories.map(serializeCategory);
}

export async function createCurrentUserCategory(input: CreateCategoryInput) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  try {
    const existing = await prisma.category.findFirst({
      where: {
        userId,
        type: input.type,
        name: { equals: input.name, mode: "insensitive" },
      },
      select: { id: true },
    });

    if (existing) {
      throw new CategoryServiceError(
        "NAME_CONFLICT",
        "A category with this name and type already exists.",
      );
    }

    const category = await prisma.category.create({
      data: {
        userId,
        name: input.name,
        type: input.type,
        monthlyBudget:
          input.monthlyBudget != null
            ? new Prisma.Decimal(input.monthlyBudget)
            : null,
      },
    });

    return serializeCategory(category);
  } catch (error) {
    if (error instanceof CategoryServiceError) {
      throw error;
    }

    if (hasPrismaErrorCode(error, "P2002")) {
      throw new CategoryServiceError(
        "NAME_CONFLICT",
        "A category with this name and type already exists.",
      );
    }

    throw error;
  }
}

export async function updateCurrentUserCategory(
  categoryId: string,
  input: UpdateCategoryInput,
) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  try {
    const category = await prisma.category.findFirst({
      where: { id: categoryId, userId },
    });

    if (!category) {
      throw new CategoryServiceError("NOT_FOUND", "Category was not found.");
    }

    if (input.name !== undefined) {
      const conflict = await prisma.category.findFirst({
        where: {
          userId,
          type: category.type,
          id: { not: categoryId },
          name: { equals: input.name, mode: "insensitive" },
        },
        select: { id: true },
      });

      if (conflict) {
        throw new CategoryServiceError(
          "NAME_CONFLICT",
          "A category with this name and type already exists.",
        );
      }
    }

    const updatedCategory = await prisma.category.update({
      where: { id: categoryId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.monthlyBudget !== undefined
          ? {
              monthlyBudget:
                input.monthlyBudget === null
                  ? null
                  : new Prisma.Decimal(input.monthlyBudget),
            }
          : {}),
      },
    });

    return serializeCategory(updatedCategory);
  } catch (error) {
    if (error instanceof CategoryServiceError) {
      throw error;
    }

    if (hasPrismaErrorCode(error, "P2002")) {
      throw new CategoryServiceError(
        "NAME_CONFLICT",
        "A category with this name and type already exists.",
      );
    }

    throw error;
  }
}

export async function deleteCurrentUserCategory(categoryId: string) {
  const userId = await getCurrentUserId();
  await requireCompletedOnboarding(userId);

  return prisma.$transaction(async (transaction) => {
    const category = await transaction.category.findFirst({
      where: { id: categoryId, userId },
      include: { _count: { select: { transactions: true } } },
    });

    if (!category) {
      throw new CategoryServiceError("NOT_FOUND", "Category was not found.");
    }

    if (category.isDefault) {
      throw new CategoryServiceError(
        "DEFAULT_CATEGORY",
        "Default categories cannot be deleted.",
      );
    }

    if (category._count.transactions > 0) {
      throw new CategoryServiceError(
        "HAS_HISTORY",
        "Categories used by transactions cannot be deleted.",
      );
    }

    await transaction.category.delete({ where: { id: categoryId } });
    return { id: categoryId };
  }, interactiveTxDefaults);
}
