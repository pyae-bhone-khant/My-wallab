"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Settings2, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";

const schema = z.object({
  name: z.string().min(1, "Name is required.").max(50),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  account: {
    id: string;
    name: string;
    isActive: boolean;
    isDefault: boolean;
    transactionCount: number;
  };
}

export function EditAccountPanel({ account }: Props) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const router = useRouter();

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: account.name },
  });

  const onRename = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.name }),
      });
      const json = await res.json() as { error?: string };
      if (!res.ok) { toast.error(json.error ?? "Failed to update."); return; }
      toast.success("Account renamed.");
      setOpen(false);
      router.refresh();
    } catch { toast.error("Failed to update."); }
    finally { setIsSubmitting(false); }
  };

  const toggleActive = async () => {
    setIsToggling(true);
    try {
      const res = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !account.isActive }),
      });
      const json = await res.json() as { error?: string };
      if (!res.ok) { toast.error(json.error ?? "Failed to update."); return; }
      toast.success(account.isActive ? "Account deactivated." : "Account reactivated.");
      setOpen(false);
      router.refresh();
    } catch { toast.error("Failed to update."); }
    finally { setIsToggling(false); }
  };

  const deleteAccount = async () => {
    if (!confirm("Delete this account? This cannot be undone.")) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/accounts/${account.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json() as { error?: string };
        toast.error(json.error ?? "Failed to delete.");
        return;
      }
      toast.success("Account deleted.");
      router.push("/accounts");
      router.refresh();
    } catch { toast.error("Failed to delete."); }
    finally { setIsDeleting(false); }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex size-9 items-center justify-center rounded-xl border border-border bg-card active:opacity-80"
      >
        <Settings2 className="size-4" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/50" onClick={() => setOpen(false)}>
          <div
            className="absolute bottom-0 left-0 right-0 rounded-t-2xl bg-background p-5 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold">Edit Account</h2>
              <button onClick={() => setOpen(false)}>
                <X className="size-5 text-muted-foreground" />
              </button>
            </div>

            <form onSubmit={handleSubmit(onRename)} className="space-y-3 mb-5">
              <input
                {...register("name")}
                className="w-full rounded-xl border border-border bg-card px-4 h-11 text-sm outline-none focus:border-primary"
              />
              {errors.name && <p className="text-xs text-expense">{errors.name.message}</p>}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2"
              >
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Save Name
              </button>
            </form>

            {!account.isDefault && (
              <div className="space-y-2">
                <button
                  onClick={toggleActive}
                  disabled={isToggling}
                  className="w-full h-11 rounded-xl border border-border bg-card text-sm font-medium flex items-center justify-center gap-2"
                >
                  {isToggling && <Loader2 className="size-4 animate-spin" />}
                  {account.isActive ? "Deactivate Account" : "Reactivate Account"}
                </button>

                {account.transactionCount === 0 && (
                  <button
                    onClick={deleteAccount}
                    disabled={isDeleting}
                    className="w-full h-11 rounded-xl border border-expense/30 bg-expense/5 text-expense text-sm font-medium flex items-center justify-center gap-2"
                  >
                    {isDeleting && <Loader2 className="size-4 animate-spin" />}
                    <Trash2 className="size-4" />
                    Delete Account
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
