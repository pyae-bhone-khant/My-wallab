import { z } from "zod";
import { MoneyAccountType } from "@/generated/prisma/client";

export const accountIdSchema = z
  .string()
  .min(1, "Account ID is required.")
  .max(64, "Account ID is invalid.");

export const accountListQuerySchema = z.object({
  includeInactive: z
    .string()
    .optional()
    .transform((v) => v === "true"),
});

export const createAccountSchema = z.object({
  name: z
    .string()
    .min(1, "Account name is required.")
    .max(50, "Name must be 50 characters or fewer."),
  type: z.nativeEnum(MoneyAccountType, { error: "Invalid account type." }),
});

export const updateAccountSchema = z.object({
  name: z
    .string()
    .min(1, "Account name is required.")
    .max(50, "Name must be 50 characters or fewer.")
    .optional(),
  type: z.nativeEnum(MoneyAccountType, { error: "Invalid account type." }).optional(),
  isActive: z.boolean().optional(),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
