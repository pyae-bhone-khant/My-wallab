"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  CloudOff,
  Loader2,
  RefreshCw,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  listPendingTransactions,
  removePendingTransaction,
  type PendingTransaction,
} from "@/lib/offline/outbox";
import {
  flushPendingTransactions,
  SYNC_CHANGED_EVENT,
} from "@/lib/offline/sync";
import { formatMMK } from "@/lib/utils/money";
import { cn } from "@/lib/utils";

// Shows transactions recorded while offline (or rejected by the server during
// sync) so queued financial data is visible and never silently lost.
export function PendingTransactions() {
  const router = useRouter();
  const [items, setItems] = useState<PendingTransaction[]>([]);
  const [syncing, setSyncing] = useState(false);
  const online = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("online", onChange);
      window.addEventListener("offline", onChange);
      return () => {
        window.removeEventListener("online", onChange);
        window.removeEventListener("offline", onChange);
      };
    },
    () => navigator.onLine,
    () => true,
  );

  const reload = useCallback(async () => {
    try {
      setItems(await listPendingTransactions());
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      listPendingTransactions()
        .then((result) => {
          if (!cancelled) setItems(result);
        })
        .catch(() => {});
    };

    load();
    window.addEventListener(SYNC_CHANGED_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(SYNC_CHANGED_EVENT, load);
    };
  }, []);

  if (items.length === 0) return null;

  const pendingCount = items.filter((i) => i.status === "pending").length;
  const failedCount = items.length - pendingCount;

  const syncNow = async () => {
    setSyncing(true);
    try {
      const result = await flushPendingTransactions();
      await reload();
      if (result) {
        if (result.synced > 0) {
          toast.success(
            `Synced ${result.synced} offline transaction${result.synced === 1 ? "" : "s"}.`,
          );
          router.refresh();
        }
        if (result.rejected > 0) {
          toast.error(
            `${result.rejected} transaction${result.rejected === 1 ? "" : "s"} could not be synced — see below.`,
          );
        }
      }
    } finally {
      setSyncing(false);
    }
  };

  const discard = async (clientId: string) => {
    await removePendingTransaction(clientId);
    await reload();
    toast.message("Offline entry discarded.");
  };

  return (
    <div className="mb-4 rounded-2xl border border-warning/40 bg-warning/5 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-warning/20">
        <div className="flex items-center gap-2 text-warning">
          <CloudOff className="size-4" />
          <p className="text-xs font-semibold">
            {pendingCount > 0
              ? `${pendingCount} offline entr${pendingCount === 1 ? "y" : "ies"} waiting to sync`
              : "Offline entries need attention"}
            {failedCount > 0 && ` · ${failedCount} failed`}
          </p>
        </div>
        {online && pendingCount > 0 && (
          <button
            type="button"
            onClick={() => void syncNow()}
            disabled={syncing}
            className="flex items-center gap-1.5 rounded-lg bg-warning/90 px-3 py-1.5 text-xs font-semibold text-warning-foreground disabled:opacity-60"
          >
            {syncing ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RefreshCw className="size-3.5" />
            )}
            Sync now
          </button>
        )}
      </div>

      <div>
        {items.map((item, index) => (
          <div
            key={item.clientId}
            className={cn(
              "flex items-center gap-3 px-4 py-3",
              index < items.length - 1 && "border-b border-warning/10",
            )}
          >
            <div
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-xl",
                item.type === "INCOME"
                  ? "bg-income-muted text-income"
                  : "bg-expense-muted text-expense",
              )}
            >
              {item.type === "INCOME" ? (
                <TrendingUp className="size-4" />
              ) : (
                <TrendingDown className="size-4" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{item.reason}</p>
              <p className="text-xs text-muted-foreground truncate">
                {item.categoryName} · {item.accountName} · {item.date}
              </p>
              {item.status === "failed" && item.error && (
                <p className="text-xs text-expense truncate mt-0.5">
                  {item.error}
                </p>
              )}
            </div>
            <p
              className={cn(
                "text-sm font-bold num shrink-0",
                item.type === "INCOME" ? "text-income" : "text-expense",
              )}
            >
              {item.type === "INCOME" ? "+" : "-"}
              {formatMMK(item.amount)}
            </p>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                  item.status === "pending"
                    ? "bg-warning/15 text-warning"
                    : "bg-expense/10 text-expense",
                )}
              >
                {item.status === "pending" ? "Pending" : "Failed"}
              </span>
              {item.status === "failed" && (
                <button
                  type="button"
                  onClick={() => void discard(item.clientId)}
                  className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground active:text-expense"
                >
                  <Trash2 className="size-3" />
                  Discard
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
