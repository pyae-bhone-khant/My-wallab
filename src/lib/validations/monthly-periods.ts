import { z } from "zod";

export const confirmAccountBalanceSchema = z.object({
  balanceId: z.string().min(1, "Balance ID is required."),
  confirmedClosingBalance: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount.")
    .refine((v) => parseFloat(v) >= 0, "Balance cannot be negative."),
});

export const confirmPeriodSchema = z.object({
  accountBalances: z
    .array(confirmAccountBalanceSchema)
    .min(1, "At least one account balance is required."),
});

export const reopenPeriodSchema = z.object({
  reason: z
    .string()
    .min(3, "Please provide a reason for reopening (at least 3 characters).")
    .max(500, "Reason must be 500 characters or fewer."),
});

export type ConfirmPeriodInput = z.infer<typeof confirmPeriodSchema>;
export type ReopenPeriodInput = z.infer<typeof reopenPeriodSchema>;
