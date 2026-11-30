"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Settings2, Loader2, Trash2, X, ChevronDown, TrendingUp, TrendingDown } from "lucide-react";
import { toast } from "sonner";

const schema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  accountId: z.string().min(1),
  categoryId: z.string().min(1),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/).refine((v) => parseFloat(v) > 0),
  reason: z.string().min(1).max(500),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
type FormValues = z.infer<typeof schema>;

interface Account { id: string; name: string; type: string }
interface Category { id: string; name: string; type: string }

interface Props {
  transaction: {
    id: string;
    type: string;
    accountId: string;
    categoryId: string;
    amount: string;
    reason: string;
    date: string;
    account: { name: string };
    category: { name: string };
  };
  accounts: Account[];
  categories: Category[];
}

export function EditTransactionPanel({ transaction, accounts, categories }: Props) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const router = useRouter();

  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: transaction.type as "INCOME" | "EXPENSE",
      accountId: transaction.accountId,
      categoryId: transaction.categoryId,
      amount: parseFloat(transaction.amount).toString(),
      reason: transaction.reason,
      date: transaction.date,
    },
  });

  const selectedType = useWatch({ control, name: "type" });
  const filteredCategories = categories.filter((c) => c.type === selectedType);

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/transactions/${transaction.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json() as { error?: string };
      if (!res.ok) { toast.error(json.error ?? "Failed to update."); return; }
      toast.success("Transaction updated.");
      setOpen(false);
      router.refresh();
    } catch { toast.error("Failed to update."); }
    finally { setIsSubmitting(false); }
  };

  const deleteTransaction = async () => {
    if (!confirm("Delete this transaction? This cannot be undone.")) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/transactions/${transaction.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json() as { error?: string };
        toast.error(json.error ?? "Failed to delete.");
        return;
      }
      toast.success("Transaction deleted.");
      router.push("/transactions");
      router.refresh();
    } catch { toast.error("Failed to delete."); }
    finally { setIsDeleting(false); }
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex size-9 items-center justify-center rounded-xl border border-border bg-card active:opacity-80">
        <Settings2 className="size-4" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/50 flex flex-col justify-end" onClick={() => setOpen(false)}>
          <div className="rounded-t-2xl bg-background p-5 pb-safe max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold">Edit Transaction</h2>
              <button onClick={() => setOpen(false)}><X className="size-5 text-muted-foreground" /></button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {/* Type */}
              <div className="flex gap-2 rounded-xl bg-muted p-1">
                {(["INCOME", "EXPENSE"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setValue("type", t)}
                    className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold ${selectedType === t ? (t === "INCOME" ? "bg-income text-income-foreground" : "bg-expense text-expense-foreground") : "text-muted-foreground"}`}>
                    {t === "INCOME" ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
                    {t === "INCOME" ? "Income" : "Expense"}
                  </button>
                ))}
              </div>

              <input {...register("amount")} type="number" inputMode="decimal" placeholder="Amount" className="w-full rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary" />
              {errors.amount && <p className="text-xs text-expense">Enter a valid amount.</p>}

              <div className="relative">
                <select {...register("accountId")} className="w-full appearance-none rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary pr-10">
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              </div>

              <div className="relative">
                <select {...register("categoryId")} className="w-full appearance-none rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary pr-10">
                  <option value="">Category…</option>
                  {filteredCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              </div>

              <input {...register("reason")} placeholder="Reason" className="w-full rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary" />
              {errors.reason && <p className="text-xs text-expense">Reason is required.</p>}

              <input {...register("date")} type="date" className="w-full rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary" />

              <button type="submit" disabled={isSubmitting}
                className={`w-full h-11 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 ${selectedType === "INCOME" ? "bg-income text-income-foreground" : "bg-expense text-expense-foreground"} disabled:opacity-60`}>
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Save Changes
              </button>

              <button type="button" onClick={deleteTransaction} disabled={isDeleting}
                className="w-full h-11 rounded-xl border border-expense/30 bg-expense/5 text-expense text-sm font-medium flex items-center justify-center gap-2">
                {isDeleting && <Loader2 className="size-4 animate-spin" />}
                <Trash2 className="size-4" /> Delete
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
