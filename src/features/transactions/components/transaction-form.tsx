"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { TrendingUp, TrendingDown, Loader2, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { formatAppDate } from "@/lib/utils/date";
import { enqueueTransaction } from "@/lib/offline/outbox";
import { saveOfflineMeta } from "@/lib/offline/meta";
import { SYNC_REQUEST_EVENT } from "@/lib/offline/sync";
import { newClientId } from "@/lib/utils/client-id";

const schema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  accountId: z.string().min(1, "Select an account."),
  categoryId: z.string().min(1, "Select a category."),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount.").refine((v) => parseFloat(v) > 0, "Amount must be greater than zero."),
  reason: z.string().min(1, "Reason is required.").max(500),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date."),
});
type FormValues = z.infer<typeof schema>;

interface Account { id: string; name: string; type: string }
interface Category { id: string; name: string; type: string }

interface Props {
  accounts: Account[];
  categories: Category[];
  defaultType?: "INCOME" | "EXPENSE";
}

export function TransactionForm({ accounts, categories, defaultType = "INCOME" }: Props) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: defaultType,
      date: formatAppDate(new Date()),
      amount: "",
      reason: "",
      accountId: accounts[0]?.id ?? "",
      categoryId: "",
    },
  });

  const selectedType = useWatch({ control, name: "type" });
  const filteredCategories = categories.filter((c) => c.type === selectedType);

  useEffect(() => {
    setValue("categoryId", "");
  }, [selectedType, setValue]);

  // Cache account/category reference data locally so the offline recorder
  // keeps working when the server is unreachable.
  useEffect(() => {
    saveOfflineMeta(accounts, categories);
  }, [accounts, categories]);

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    // Stable client-generated ID makes retries and offline sync idempotent —
    // the server dedupes on (userId, clientId) so an entry can never be
    // recorded twice.
    const clientId = newClientId();

    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, clientId }),
      });
      const json = await res.json() as { error?: string };
      if (!res.ok) { toast.error(json.error ?? "Failed to save transaction."); return; }
      toast.success("Transaction saved!");
      router.push("/transactions");
      router.refresh();
    } catch {
      // Network failure — keep the entry in the local outbox and sync it
      // automatically when connectivity returns. Server rejections above
      // (4xx/5xx responses) are never queued.
      const account = accounts.find((a) => a.id === data.accountId);
      const category = categories.find((c) => c.id === data.categoryId);
      await enqueueTransaction({
        clientId,
        type: data.type,
        accountId: data.accountId,
        accountName: account?.name ?? "Account",
        categoryId: data.categoryId,
        categoryName: category?.name ?? "Category",
        amount: data.amount,
        reason: data.reason,
        date: data.date,
      });
      window.dispatchEvent(new Event(SYNC_REQUEST_EVENT));
      toast.success("Saved offline — will sync when you're back online.");
      router.push("/transactions");
      router.refresh();
    } finally { setIsSubmitting(false); }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {/* Type toggle */}
      <div className="flex gap-2 rounded-xl bg-muted p-1">
        {(["INCOME", "EXPENSE"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setValue("type", t)}
            className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors ${
              selectedType === t
                ? t === "INCOME"
                  ? "bg-income text-income-foreground shadow-sm"
                  : "bg-expense text-expense-foreground shadow-sm"
                : "text-muted-foreground"
            }`}
          >
            {t === "INCOME" ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
            {t === "INCOME" ? "Income" : "Expense"}
          </button>
        ))}
      </div>

      {/* Amount */}
      <div>
        <label className="block text-sm font-medium mb-2">Amount (MMK)</label>
        <input
          {...register("amount")}
          type="number"
          inputMode="decimal"
          placeholder="0"
          className="w-full rounded-xl border border-border bg-card px-4 h-12 text-lg font-bold num outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        {errors.amount && <p className="mt-1 text-xs text-expense">{errors.amount.message}</p>}
      </div>

      {/* Account */}
      <div>
        <label className="block text-sm font-medium mb-2">Account</label>
        <div className="relative">
          <select
            {...register("accountId")}
            className="w-full appearance-none rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary pr-10"
          >
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        </div>
        {errors.accountId && <p className="mt-1 text-xs text-expense">{errors.accountId.message}</p>}
      </div>

      {/* Category */}
      <div>
        <label className="block text-sm font-medium mb-2">Category</label>
        <div className="relative">
          <select
            {...register("categoryId")}
            className="w-full appearance-none rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary pr-10"
          >
            <option value="">Select category…</option>
            {filteredCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        </div>
        {errors.categoryId && <p className="mt-1 text-xs text-expense">{errors.categoryId.message}</p>}
      </div>

      {/* Reason */}
      <div>
        <label className="block text-sm font-medium mb-2">Reason</label>
        <input
          {...register("reason")}
          placeholder="e.g. Monthly salary, Lunch..."
          className="w-full rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        {errors.reason && <p className="mt-1 text-xs text-expense">{errors.reason.message}</p>}
      </div>

      {/* Date */}
      <div>
        <label className="block text-sm font-medium mb-2">Date</label>
        <input
          {...register("date")}
          type="date"
          className="w-full rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary"
        />
        {errors.date && <p className="mt-1 text-xs text-expense">{errors.date.message}</p>}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className={`w-full h-12 rounded-xl font-semibold flex items-center justify-center gap-2 ${
          selectedType === "INCOME"
            ? "bg-income text-income-foreground"
            : "bg-expense text-expense-foreground"
        } disabled:opacity-60`}
      >
        {isSubmitting && <Loader2 className="size-4 animate-spin" />}
        Save Transaction
      </button>
    </form>
  );
}
