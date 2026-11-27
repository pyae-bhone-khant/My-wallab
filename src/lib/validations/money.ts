import { z } from "zod";

export const nonNegativeMoneySchema = z
  .string()
  .trim()
  .min(1, "Enter an amount.")
  .regex(
    /^\d{1,18}(?:\.\d{1,2})?$/,
    "Enter a non-negative amount with up to 2 decimal places.",
  );

export const positiveMoneySchema = nonNegativeMoneySchema.refine(
  (value) => !/^0+(?:\.0{1,2})?$/.test(value),
  "Amount must be greater than zero.",
);
