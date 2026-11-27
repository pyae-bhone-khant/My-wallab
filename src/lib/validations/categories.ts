import { z } from "zod";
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

export const createCategorySchema = z
  .object({
    name: categoryNameSchema,
    type: transactionTypeSchema,
  })
  .strict();

export const updateCategorySchema = z
  .object({ name: categoryNameSchema })
  .strict();

export const categoryListQuerySchema = z.object({
  type: transactionTypeSchema.optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
