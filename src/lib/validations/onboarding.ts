import { z } from "zod";
import { nonNegativeMoneySchema } from "@/lib/validations/money";

const openingBalanceSchema = nonNegativeMoneySchema;

export const onboardingSchema = z.object({
  cashBalance: openingBalanceSchema,
  kbzPayBalance: openingBalanceSchema,
  ayaPayBalance: openingBalanceSchema,
});

export type OnboardingValues = z.infer<typeof onboardingSchema>;
