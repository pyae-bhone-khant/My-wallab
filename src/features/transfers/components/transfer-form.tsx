"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { ArrowRight, CalendarDays, StickyNote, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createTransferSchema } from "@/lib/validations/transfers";
import { cn } from "@/lib/utils";

type FormValues = z.infer<typeof createTransferSchema>;

interface Account {
  id: string;
  name: string;
  currentBalance: string;
}

interface TransferFormProps {
  accounts: Account[];
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function TransferForm({ accounts, onSuccess, onCancel }: TransferFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(createTransferSchema),
    defaultValues: {
      fromAccountId: "",
      toAccountId: "",
      amount: "",
      note: "",
      date: today,
    },
  });

  const fromId = useWatch({ control, name: "fromAccountId" });
  const toId = useWatch({ control, name: "toAccountId" });

  const fromAccount = accounts.find((a) => a.id === fromId);
  const toAccount = accounts.find((a) => a.id === toId);

  async function onSubmit(values: FormValues) {
    setServerError(null);
    try {
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = (await res.json()) as { transfer?: unknown; error?: string };

      if (!res.ok) {
        setServerError(data.error ?? "Could not create transfer.");
        return;
      }

      toast.success("Transfer recorded", {
        description: `${fromAccount?.name ?? "Account"} → ${toAccount?.name ?? "Account"}`,
      });
      router.refresh();
      onSuccess?.();
    } catch {
      setServerError("Unable to create transfer. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {/* Info banner */}
      <div className="flex items-start gap-3 rounded-xl border border-transfer-muted bg-transfer-muted/50 px-4 py-3 text-transfer">
        <ArrowRight className="mt-0.5 size-4 shrink-0" />
        <p className="text-xs leading-relaxed">
          Transfers move money between your accounts. They don&apos;t count as income or expense, so your total balance stays the same.
        </p>
      </div>

      {/* From account */}
      <div className="space-y-1.5">
        <Label htmlFor="fromAccountId">From account</Label>
        <Select
          value={fromId}
          onValueChange={(v) => {
            setValue("fromAccountId", v, { shouldValidate: true });
            // Reset toAccountId if it became same
            if (v === toId) setValue("toAccountId", "", { shouldValidate: true });
          }}
        >
          <SelectTrigger id="fromAccountId" className={cn(errors.fromAccountId && "border-destructive")}>
            <SelectValue placeholder="Select source account" />
          </SelectTrigger>
          <SelectContent>
            {accounts.map((acc) => (
              <SelectItem key={acc.id} value={acc.id} disabled={acc.id === toId}>
                <span className="font-medium">{acc.name}</span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {Number(acc.currentBalance).toLocaleString()} MMK
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.fromAccountId && (
          <p className="text-xs text-destructive" role="alert">{errors.fromAccountId.message}</p>
        )}
      </div>

      {/* Arrow divider */}
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <div className="flex size-8 items-center justify-center rounded-full border-2 border-transfer bg-transfer-muted text-transfer">
          <ArrowRight className="size-4" />
        </div>
        <div className="h-px flex-1 bg-border" />
      </div>

      {/* To account */}
      <div className="space-y-1.5">
        <Label htmlFor="toAccountId">To account</Label>
        <Select
          value={toId}
          onValueChange={(v) => {
            setValue("toAccountId", v, { shouldValidate: true });
            if (v === fromId) setValue("fromAccountId", "", { shouldValidate: true });
          }}
        >
          <SelectTrigger id="toAccountId" className={cn(errors.toAccountId && "border-destructive")}>
            <SelectValue placeholder="Select destination account" />
          </SelectTrigger>
          <SelectContent>
            {accounts.map((acc) => (
              <SelectItem key={acc.id} value={acc.id} disabled={acc.id === fromId}>
                <span className="font-medium">{acc.name}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.toAccountId && (
          <p className="text-xs text-destructive" role="alert">{errors.toAccountId.message}</p>
        )}
      </div>

      {/* Amount */}
      <div className="space-y-1.5">
        <Label htmlFor="transfer-amount">Amount</Label>
        <div className="relative">
          <Input
            id="transfer-amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            className={cn(
              "pr-14 text-right text-base font-semibold num h-12",
              errors.amount && "border-destructive",
            )}
            {...register("amount")}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs font-semibold text-muted-foreground">
            MMK
          </span>
        </div>
        {errors.amount && (
          <p className="text-xs text-destructive" role="alert">{errors.amount.message}</p>
        )}
      </div>

      {/* Date */}
      <div className="space-y-1.5">
        <Label htmlFor="transfer-date">Date</Label>
        <div className="relative">
          <CalendarDays className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="transfer-date"
            type="date"
            className={cn("pl-10", errors.date && "border-destructive")}
            {...register("date")}
          />
        </div>
        {errors.date && (
          <p className="text-xs text-destructive" role="alert">{errors.date.message}</p>
        )}
      </div>

      {/* Note (optional) */}
      <div className="space-y-1.5">
        <Label htmlFor="transfer-note">
          Note{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <div className="relative">
          <StickyNote className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="transfer-note"
            type="text"
            placeholder="e.g. Top-up for bills"
            className="pl-10"
            {...register("note")}
          />
        </div>
      </div>

      {/* Server error */}
      {serverError && (
        <div
          className="rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          {serverError}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3 pt-1">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            <X className="size-4" />
            Cancel
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Save transfer"}
        </Button>
      </div>
    </form>
  );
}
