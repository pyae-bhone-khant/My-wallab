"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, RotateCcw, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { formatMMK } from "@/lib/utils/money";

interface AccountBalance {
  id: string;
  accountId: string;
  account: { id: string; name: string; type: string };
  calculatedClosingBalance: string;
  confirmedClosingBalance: string | null;
  needsReview: boolean;
}

interface Period {
  id: string;
  status: string;
  accountBalances: AccountBalance[];
}

export function ClosingPanel({ period }: { period: Period }) {
  const [mode, setMode] = useState<"idle" | "confirm" | "reopen">("idle");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [balances, setBalances] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const ab of period.accountBalances) {
      init[ab.id] = ab.confirmedClosingBalance ?? ab.calculatedClosingBalance;
    }
    return init;
  });
  const router = useRouter();

  if (period.status === "CONFIRMED") {
    return (
      <>
        <button
          onClick={() => setMode("reopen")}
          className="flex items-center gap-2 text-sm text-muted-foreground active:opacity-80"
        >
          <RotateCcw className="size-4" /> Reopen Month
        </button>

        {mode === "reopen" && (
          <div className="fixed inset-0 z-50 bg-black/50 flex flex-col justify-end" onClick={() => setMode("idle")}>
            <div className="rounded-t-2xl bg-background p-5 pb-safe" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold">Reopen Month</h2>
                <button onClick={() => setMode("idle")}><X className="size-5 text-muted-foreground" /></button>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Reopening will clear confirmed balances and mark future months for review.
              </p>
              <textarea
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Reason for reopening…"
                rows={3}
                className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm outline-none focus:border-primary resize-none mb-3"
              />
              <button
                disabled={isSubmitting || reopenReason.trim().length < 3}
                onClick={async () => {
                  setIsSubmitting(true);
                  try {
                    const res = await fetch(`/api/monthly-periods/${period.id}?action=reopen`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ reason: reopenReason.trim() }),
                    });
                    const json = await res.json() as { error?: string };
                    if (!res.ok) { toast.error(json.error ?? "Failed to reopen."); return; }
                    toast.success("Month reopened.");
                    setMode("idle");
                    router.refresh();
                  } catch { toast.error("Failed to reopen."); }
                  finally { setIsSubmitting(false); }
                }}
                className="w-full h-11 rounded-xl bg-amber-500 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Reopen Month
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <button
        onClick={() => setMode("confirm")}
        className="w-full h-11 rounded-xl bg-income text-white font-semibold text-sm flex items-center justify-center gap-2 active:opacity-80"
      >
        <CheckCircle2 className="size-4" />
        Confirm Closing Balances
      </button>

      {mode === "confirm" && (
        <div className="fixed inset-0 z-50 bg-black/50 flex flex-col justify-end" onClick={() => setMode("idle")}>
          <div className="rounded-t-2xl bg-background p-5 pb-safe max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">Confirm Balances</h2>
              <button onClick={() => setMode("idle")}><X className="size-5 text-muted-foreground" /></button>
            </div>
            <p className="text-xs text-muted-foreground mb-4">
              Enter the actual closing balance for each account. The adjustment difference is recorded automatically.
            </p>

            <div className="space-y-4 mb-5">
              {period.accountBalances.map((ab) => (
                <div key={ab.id}>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-medium">{ab.account.name}</label>
                    <span className="text-xs text-muted-foreground">
                      Calculated: <span className="num">{formatMMK(ab.calculatedClosingBalance)}</span>
                    </span>
                  </div>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={balances[ab.id] ?? ""}
                    onChange={(e) => setBalances((prev) => ({ ...prev, [ab.id]: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-card px-4 h-11 text-sm num outline-none focus:border-primary"
                    placeholder="Actual closing balance"
                  />
                </div>
              ))}
            </div>

            <button
              disabled={isSubmitting}
              onClick={async () => {
                const accountBalances = period.accountBalances.map((ab) => ({
                  balanceId: ab.id,
                  confirmedClosingBalance: balances[ab.id] ?? "0",
                }));

                setIsSubmitting(true);
                try {
                  const res = await fetch(`/api/monthly-periods/${period.id}`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ accountBalances }),
                  });
                  const json = await res.json() as { error?: string };
                  if (!res.ok) { toast.error(json.error ?? "Failed to confirm."); return; }
                  toast.success("Month confirmed! Next month's opening balances are set.");
                  setMode("idle");
                  router.refresh();
                } catch { toast.error("Failed to confirm."); }
                finally { setIsSubmitting(false); }
              }}
              className="w-full h-11 rounded-xl bg-income text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              <CheckCircle2 className="size-4" />
              Confirm Month
            </button>
          </div>
        </div>
      )}
    </>
  );
}
