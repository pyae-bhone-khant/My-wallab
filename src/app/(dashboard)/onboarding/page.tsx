import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const instant = false;
import { getOnboardingStatus } from "@/features/onboarding/server/onboarding";
import { OnboardingForm } from "@/features/onboarding/components/onboarding-form";

export const metadata: Metadata = {
  title: "Set up accounts",
  description: "Enter your opening balances to start tracking.",
};

export default async function OnboardingPage() {
  const { isComplete } = await getOnboardingStatus();

  if (isComplete) redirect("/dashboard");

  return (
    <div className="min-h-svh bg-background px-4 py-6 pt-safe">
      <div className="mx-auto max-w-md">
        {/* Header */}
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Step 1 of 1
          </p>
          <h1 className="mt-2 text-2xl font-bold leading-tight">
            Where&apos;s your money?
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Enter the actual amount in each account right now. These become your
            opening balances — they are not counted as income.
          </p>
        </div>

        <OnboardingForm />
      </div>
    </div>
  );
}
