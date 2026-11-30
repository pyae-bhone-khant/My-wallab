"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Balance {
  balanceId: string;
  amount: string;
}

interface Props {
  periodId: string;
  monthLabel: string;
  confirmed: boolean;
  balances: Balance[];
}

export function MonthConfirmToggle({
  periodId,
  monthLabel,
  confirmed,
  balances,
}: Props) {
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
                balanceId: b.balanceId,
                confirmedClosingBalance: b.amount,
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
      toast.success(next ? `${monthLabel} confirmed.` : `${monthLabel} unconfirmed.`);
      router.refresh();
    } catch {
      toast.error("Something went wrong.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-sm">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors",
          confirmed ? "bg-income/15 text-income" : "bg-muted text-muted-foreground",
        )}
      >
        <CalendarCheck className="size-5" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{monthLabel}</p>
        <p className="text-xs text-muted-foreground">
          {confirmed ? "Confirmed — balances carried forward" : "Tap to confirm & carry forward"}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={confirmed}
        aria-label={confirmed ? "Unconfirm month" : "Confirm month"}
        disabled={pending}
        onClick={() => toggle(!confirmed)}
        className={cn(
          "relative flex h-8 w-16 shrink-0 items-center rounded-full px-1 transition-colors duration-200",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          "disabled:opacity-60",
          confirmed ? "bg-income justify-end" : "bg-muted justify-start",
        )}
      >
        {pending ? (
          <span className="flex size-6 items-center justify-center rounded-full bg-white text-foreground shadow">
            <Loader2 className="size-3.5 animate-spin" />
          </span>
        ) : (
          <span
            className={cn(
              "flex size-6 items-center justify-center rounded-full bg-white shadow transition-transform duration-200",
              confirmed ? "text-income" : "text-muted-foreground",
            )}
          >
            {confirmed ? <Check className="size-3.5" strokeWidth={3} /> : <X className="size-3.5" strokeWidth={3} />}
          </span>
        )}
      </button>
    </div>
  );
}
