import { z } from "zod";
import { accountIdSchema } from "@/lib/validations/accounts";
import { positiveMoneySchema } from "@/lib/validations/money";
import { parseAppDate } from "@/lib/utils/date";

export const transferIdSchema = z
  .string()
  .min(1, "Transfer ID is required.")
  .max(64, "Transfer ID is invalid.");

const transferDateSchema = z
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

const noteSchema = z
  .string()
  .trim()
  .max(500, "Note must contain 500 characters or fewer.")
  .optional();

export const createTransferSchema = z
  .object({
    fromAccountId: accountIdSchema,
    toAccountId: accountIdSchema,
    amount: positiveMoneySchema,
    note: noteSchema,
    date: transferDateSchema,
  })
  .strict()
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: "Source and destination accounts must be different.",
    path: ["toAccountId"],
  });

export const updateTransferSchema = z
  .object({
    fromAccountId: accountIdSchema.optional(),
    toAccountId: accountIdSchema.optional(),
    amount: positiveMoneySchema.optional(),
    note: noteSchema,
    date: transferDateSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one change.",
  })
  .refine(
    (data) =>
      !data.fromAccountId ||
      !data.toAccountId ||
      data.fromAccountId !== data.toAccountId,
    {
      message: "Source and destination accounts must be different.",
      path: ["toAccountId"],
    },
  );

export const transferListQuerySchema = z
  .object({
    page: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .refine((v) => Number.isSafeInteger(v) && v > 0)
      .default(1),
    pageSize: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .refine((v) => Number.isSafeInteger(v) && v > 0 && v <= 100)
      .default(20),
    from: transferDateSchema.optional(),
    to: transferDateSchema.optional(),
    accountId: accountIdSchema.optional(),
  })
  .refine(
    (data) => !data.from || !data.to || data.from <= data.to,
    { message: "Start date must not be after end date." },
  );

export type CreateTransferInput = z.infer<typeof createTransferSchema>;
export type UpdateTransferInput = z.infer<typeof updateTransferSchema>;
export type TransferListQuery = z.infer<typeof transferListQuerySchema>;
