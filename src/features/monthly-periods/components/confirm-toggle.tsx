"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Balance {
  id: string;
  calculatedClosingBalance: string;
}

interface Props {
  periodId: string;
  confirmed: boolean;
  balances: Balance[];
}

export function ConfirmToggle({ periodId, confirmed, balances }: Props) {
  const [pending, setPending] = useState(false);
  const router = useRouter();

  const toggle = async (next: boolean) => {
    setPending(true);
    try {
      const res = next
        ? await fetch(`/api/monthly-periods/${periodId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accountBalances: balances.map((b) => ({
                balanceId: b.id,
                confirmedClosingBalance: b.calculatedClosingBalance,
              })),
            }),
          })
        : await fetch(`/api/monthly-periods/${periodId}?action=reopen`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reason: "Turned off confirm" }),
          });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Something went wrong.");
        return;
      }
      toast.success(next ? "Month confirmed." : "Month unconfirmed.");
      router.refresh();
    } catch {
      toast.error("Something went wrong.");
    } finally {
      setPending(false);
    }
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={confirmed}
      aria-label={confirmed ? "Unconfirm month" : "Confirm month"}
      disabled={pending}
      onClick={() => toggle(!confirmed)}
      className={cn(
        "relative flex h-8 w-16 shrink-0 items-center rounded-full px-1 shadow-inner transition-colors duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "disabled:opacity-60",
        confirmed ? "justify-end bg-income" : "justify-start bg-muted",
      )}
    >
      <span
        className={cn(
          "flex size-6 items-center justify-center rounded-full bg-white shadow-md",
          confirmed ? "text-income" : "text-muted-foreground",
        )}
      >
        {pending ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : confirmed ? (
          <Check className="size-3.5" strokeWidth={3} />
        ) : (
          <X className="size-3.5" strokeWidth={3} />
        )}
      </span>
    </button>
  );
}
