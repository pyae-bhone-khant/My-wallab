import { z } from "zod";

export const confirmPeriodSchema = z.object({}).strict();

export const reopenPeriodSchema = z.object({
  reason: z
    .string()
    .min(3, "Please provide a reason for reopening (at least 3 characters).")
    .max(500, "Reason must be 500 characters or fewer."),
});

export type ReopenPeriodInput = z.infer<typeof reopenPeriodSchema>;
