"use server";

import { createInitialFinancialSetup } from "@/features/onboarding/server/onboarding";
import { onboardingSchema } from "@/lib/validations/onboarding";

export type CompleteOnboardingResult =
  | { success: true; created: boolean }
  | {
      success: false;
      code: "VALIDATION_ERROR" | "INTERNAL_ERROR";
      error: string;
    };

export async function completeOnboarding(
  input: unknown,
): Promise<CompleteOnboardingResult> {
  const parsedInput = onboardingSchema.safeParse(input);

  if (!parsedInput.success) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      error: "Check each opening balance and try again.",
    };
  }

  try {
    const result = await createInitialFinancialSetup(parsedInput.data);
    return { success: true, created: result.status === "created" };
  } catch (error) {
    console.error("Initial financial setup failed.", error);
    return {
      success: false,
      code: "INTERNAL_ERROR",
      error: "Unable to save your opening balances. Please try again.",
    };
  }
}
