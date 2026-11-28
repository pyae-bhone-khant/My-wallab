import { z } from "zod";
import { nonNegativeMoneySchema } from "@/lib/validations/money";
import { transactionTypeSchema } from "@/lib/validations/transactions";

export const categoryIdSchema = z
  .string()
  .min(1, "Category ID is required.")
  .max(64, "Category ID is invalid.");

const categoryNameSchema = z
  .string()
  .trim()
  .min(1, "Category name is required.")
  .max(60, "Category name must contain 60 characters or fewer.");

// null clears the budget; omitted leaves it unchanged on update.
const monthlyBudgetSchema = z
  .union([nonNegativeMoneySchema, z.null()])
  .optional();

export const createCategorySchema = z
  .object({
    name: categoryNameSchema,
    type: transactionTypeSchema,
    monthlyBudget: monthlyBudgetSchema,
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: categoryNameSchema.optional(),
    monthlyBudget: monthlyBudgetSchema,
  })
  .strict()
  .refine((data) => data.name !== undefined || data.monthlyBudget !== undefined, {
    message: "Provide at least one change.",
  });

export const categoryListQuerySchema = z.object({
  type: transactionTypeSchema.optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
