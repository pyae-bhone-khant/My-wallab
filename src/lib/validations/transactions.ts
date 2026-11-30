import { z } from "zod";
import { accountIdSchema } from "@/lib/validations/accounts";
import { positiveMoneySchema } from "@/lib/validations/money";
import { parseAppDate } from "@/lib/utils/date";

export const transactionTypeSchema = z.enum(["INCOME", "EXPENSE"]);

export const clientIdSchema = z
  .string()
  .min(8, "Client ID is invalid.")
  .max(64, "Client ID is invalid.");

export const transactionIdSchema = z
  .string()
  .min(1, "Transaction ID is required.")
  .max(64, "Transaction ID is invalid.");

const categoryIdSchema = z
  .string()
  .min(1, "Category is required.")
  .max(64, "Category ID is invalid.");

const transactionDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.")
  .refine(
    (value) => {
      try {
        parseAppDate(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Enter a valid date." },
  );

const reasonSchema = z
  .string()
  .trim()
  .min(1, "Reason is required.")
  .max(500, "Reason must contain 500 characters or fewer.");

const transactionFields = {
  accountId: accountIdSchema,
  categoryId: categoryIdSchema,
  type: transactionTypeSchema,
  amount: positiveMoneySchema,
  reason: reasonSchema,
  date: transactionDateSchema,
} as const;

export const createTransactionSchema = z
  .object({
    ...transactionFields,
    clientId: clientIdSchema.optional(),
  })
  .strict();

export const offlineTransactionItemSchema = z
  .object({
    clientId: clientIdSchema,
    ...transactionFields,
  })
  .strict();

export const syncTransactionsRequestSchema = z
  .object({
    items: z.array(offlineTransactionItemSchema).min(1).max(50),
  })
  .strict();

export const updateTransactionSchema = z
  .object({
    accountId: accountIdSchema.optional(),
    categoryId: categoryIdSchema.optional(),
    type: transactionTypeSchema.optional(),
    amount: positiveMoneySchema.optional(),
    reason: reasonSchema.optional(),
    date: transactionDateSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one transaction change.",
  });

const positiveIntegerQuery = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .refine((value) => Number.isSafeInteger(value) && value > 0);

export const transactionListQuerySchema = z
  .object({
    page: positiveIntegerQuery
      .default(1)
      .refine((value) => value <= 1_000_000),
    pageSize: positiveIntegerQuery
      .default(20)
      .refine((value) => value <= 100),
    from: transactionDateSchema.optional(),
    to: transactionDateSchema.optional(),
    accountId: accountIdSchema.optional(),
    categoryId: categoryIdSchema.optional(),
    type: transactionTypeSchema.optional(),
    search: z.string().trim().max(100).optional(),
  })
  .refine(
    (value) => !value.from || !value.to || value.from <= value.to,
    { message: "The start date must not be after the end date." },
  );

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type OfflineTransactionItem = z.infer<typeof offlineTransactionItemSchema>;
export type SyncTransactionsRequest = z.infer<typeof syncTransactionsRequestSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type TransactionListQuery = z.infer<typeof transactionListQuerySchema>;
