"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Banknote, Smartphone, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { onboardingSchema, type OnboardingValues } from "@/lib/validations/onboarding";
import { cn } from "@/lib/utils";

const accounts = [
  {
    name: "cashBalance" as const,
    label: "Cash",
    description: "Physical cash you currently hold",
    icon: Banknote,
    color: "bg-account-cash",
    textColor: "text-account-cash",
    bgMuted: "bg-account-cash/10",
  },
  {
    name: "kbzPayBalance" as const,
    label: "KBZPay",
    description: "Your KBZPay mobile wallet",
    icon: Smartphone,
    color: "bg-account-kbzpay",
    textColor: "text-account-kbzpay",
    bgMuted: "bg-account-kbzpay/10",
  },
  {
    name: "ayaPayBalance" as const,
    label: "AYA Pay",
    description: "Your AYA Pay mobile wallet",
    icon: Smartphone,
    color: "bg-account-ayapay",
    textColor: "text-account-ayapay",
    bgMuted: "bg-account-ayapay/10",
  },
] as const;

export function OnboardingForm() {
  const router = useRouter();
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: { cashBalance: "0", kbzPayBalance: "0", ayaPayBalance: "0" },
  });

  const values = useWatch({ control });
  const totalBalance =
    (parseFloat(values.cashBalance ?? "0") || 0) +
    (parseFloat(values.kbzPayBalance ?? "0") || 0) +
    (parseFloat(values.ayaPayBalance ?? "0") || 0);

  async function onSubmit(data: OnboardingValues) {
    setSubmissionError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !result.success) {
        const message = result.error ?? "Could not save balances. Try again.";
        setSubmissionError(message);
        toast.error(message);
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setSubmissionError("Could not save balances. Please try again.");
      toast.error("Could not save balances. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {/* Total preview */}
      <div className="mb-6 rounded-2xl bg-hero p-5 text-hero-foreground">
        <p className="text-sm font-medium text-hero-muted">Total balance</p>
        <p className="mt-1 text-3xl font-bold num">
          {totalBalance.toLocaleString("en-US", { maximumFractionDigits: 0 })}
          <span className="ml-2 text-lg font-medium text-hero-muted">MMK</span>
        </p>
      </div>

      {/* Account fields */}
      <div className="space-y-3">
        {accounts.map((account) => {
          const Icon = account.icon;
          const error = errors[account.name];

          return (
            <div
              key={account.name}
              className={cn(
                "rounded-2xl border border-border bg-card p-4",
                error && "border-destructive/40",
              )}
            >
              <div className="flex items-center gap-3 mb-3">
                <div
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    account.bgMuted,
                    account.textColor,
                  )}
                >
                  <Icon className="size-5" />
                </div>
                <div>
                  <p className="font-semibold text-sm">{account.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {account.description}
                  </p>
                </div>
              </div>

              <div className="relative">
                <Input
                  id={account.name}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  className="pr-14 text-right text-base font-semibold num h-12 rounded-xl"
                  aria-invalid={Boolean(error)}
                  disabled={isSubmitting}
                  {...register(account.name)}
                />
                <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs font-semibold text-muted-foreground">
                  MMK
                </span>
              </div>
              {error && (
                <p className="mt-1.5 text-xs text-destructive" role="alert">
                  {error.message}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {submissionError && (
        <div
          className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          {submissionError}
        </div>
      )}

      <div className="mt-6 space-y-3">
        <Button
          type="submit"
          className="w-full gap-2"
          size="lg"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            "Saving…"
          ) : (
            <>
              Save and start tracking
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          You can add more accounts after setup
        </p>
      </div>
    </form>
  );
}
