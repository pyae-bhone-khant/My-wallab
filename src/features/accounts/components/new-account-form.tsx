"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MoneyAccountType } from "@/generated/prisma/enums";
import { Wallet, Smartphone, Landmark, Package, Loader2 } from "lucide-react";
import { toast } from "sonner";

const schema = z.object({
  name: z.string().min(1, "Account name is required.").max(50),
  type: z.nativeEnum(MoneyAccountType),
});

type FormValues = z.infer<typeof schema>;

const accountTypes = [
  { value: MoneyAccountType.CASH, label: "Cash", icon: Wallet },
  { value: MoneyAccountType.MOBILE_WALLET, label: "Mobile Wallet", icon: Smartphone },
  { value: MoneyAccountType.BANK_ACCOUNT, label: "Bank Account", icon: Landmark },
  { value: MoneyAccountType.OTHER, label: "Other", icon: Package },
];

export function NewAccountForm() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, setValue, control, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { type: MoneyAccountType.CASH },
  });

  const selectedType = useWatch({ control, name: "type" });

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json() as { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Failed to create account.");
        return;
      }
      toast.success("Account created!");
      router.push("/accounts");
      router.refresh();
    } catch {
      toast.error("Failed to create account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Account type */}
      <div>
        <label className="block text-sm font-medium mb-3">Account Type</label>
        <div className="grid grid-cols-2 gap-3">
          {accountTypes.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setValue("type", value)}
              className={`flex items-center gap-3 rounded-xl border p-3 text-left text-sm font-medium transition-colors ${
                selectedType === value
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border bg-card text-foreground active:opacity-80"
              }`}
            >
              <Icon className="size-4 shrink-0" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Name */}
      <div>
        <label className="block text-sm font-medium mb-2">Account Name</label>
        <input
          {...register("name")}
          placeholder="e.g. CB Bank, Savings..."
          className="w-full rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        {errors.name && <p className="mt-1 text-xs text-expense">{errors.name.message}</p>}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full h-12 rounded-xl bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-2 active:opacity-80 disabled:opacity-60"
      >
        {isSubmitting && <Loader2 className="size-4 animate-spin" />}
        Create Account
      </button>
    </form>
  );
}
