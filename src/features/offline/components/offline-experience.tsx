"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  CloudOff,
  Loader2,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  enqueueTransaction,
  listPendingTransactions,
  type PendingTransaction,
} from "@/lib/offline/outbox";
import { loadOfflineMeta, type OfflineMeta } from "@/lib/offline/meta";
import {
  flushPendingTransactions,
  SYNC_CHANGED_EVENT,
} from "@/lib/offline/sync";
import { newClientId } from "@/lib/utils/client-id";
import { formatAppDate } from "@/lib/utils/date";
import { formatMMK } from "@/lib/utils/money";
import { cn } from "@/lib/utils";

function todayString(): string {
  return formatAppDate(new Date());
}

// Fully self-contained offline screen: precached by the service worker, it
// lets the user keep recording transactions with no connectivity. Entries go
// to the same IndexedDB outbox the online app uses, then sync automatically
// once the server is reachable again.
export function OfflineExperience() {
  const [meta] = useState<OfflineMeta | null>(() =>
    typeof window === "undefined" ? null : loadOfflineMeta(),
  );
  const [items, setItems] = useState<PendingTransaction[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [showAppLink, setShowAppLink] = useState(false);
  const [savedCount, setSavedCount] = useState(0);

  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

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

  const categories =
    meta?.categories.filter((c) => c.type === type) ?? [];
  const effectiveAccountId =
    accountId || meta?.accounts[0]?.id || "";

  const reload = useCallback(async () => {
    try {
      setItems(await listPendingTransactions());
    } catch {
      setItems([]);
    }
  }, []);

  const trySync = useCallback(async () => {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      const result = await flushPendingTransactions();
      await reload();
      if (result && result.synced > 0) {
        setSyncMessage(
          `${result.synced} offline entr${result.synced === 1 ? "y" : "ies"} synced successfully.`,
        );
        setShowAppLink(true);
      } else if (result === null) {
        setSyncMessage("Can't reach the server yet — will keep retrying.");
        setShowAppLink(false);
      } else if (result.rejected > 0) {
        setSyncMessage(
          `${result.rejected} entr${result.rejected === 1 ? "y was" : "ies were"} rejected by the server — open the app to review.`,
        );
        setShowAppLink(true);
      }
    } finally {
      setSyncing(false);
    }
  }, [reload]);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      listPendingTransactions()
        .then((result) => {
          if (!cancelled) setItems(result);
        })
        .catch(() => {});
    };
    const onSyncChanged = () => void reload();
    const onOnline = () => void trySync();

    load();
    window.addEventListener(SYNC_CHANGED_EVENT, onSyncChanged);
    window.addEventListener("online", onOnline);
    // Deferred so state updates stay async and the prerender stays stable.
    const initialSync = window.setTimeout(() => {
      void trySync();
      setDate((current) => current || todayString());
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(initialSync);
      window.removeEventListener(SYNC_CHANGED_EVENT, onSyncChanged);
      window.removeEventListener("online", onOnline);
    };
  }, [reload, trySync]);

  const pendingCount = items.filter((i) => i.status === "pending").length;
  const failedCount = items.filter((i) => i.status === "failed").length;

  const submit = async () => {
    setFormError(null);
    const trimmedReason = reason.trim();
    const parsedAmount = parseFloat(amount);

    if (!effectiveAccountId) return setFormError("Select an account.");
    if (!categoryId) return setFormError("Select a category.");
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || !(parsedAmount > 0)) {
      return setFormError("Enter a valid amount.");
    }
    if (!trimmedReason) return setFormError("Reason is required.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || todayString())) {
      return setFormError("Enter a date.");
    }
    const effectiveDate = date || todayString();

    const account = meta?.accounts.find((a) => a.id === effectiveAccountId);
    const category = meta?.categories.find((c) => c.id === categoryId);

    try {
      await enqueueTransaction({
        clientId: newClientId(),
        type,
        accountId: effectiveAccountId,
        accountName: account?.name ?? "Account",
        categoryId,
        categoryName: category?.name ?? "Category",
        amount,
        reason: trimmedReason.slice(0, 500),
        date: effectiveDate,
      });
      setSavedCount((c) => c + 1);
      setAmount("");
      setReason("");
      setCategoryId("");
      await reload();
    } catch {
      setFormError("Could not save on this device — try again.");
    }
  };

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <div className="flex-1 px-4 pt-10 pb-8 max-w-md mx-auto w-full">
        <div className="text-center mb-6">
          <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <CloudOff className="size-7" />
          </div>
          <h1 className="text-xl font-bold">You&apos;re offline</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {online
              ? "Can't reach the server. You can still record entries — they'll sync automatically."
              : "No internet connection. You can still record entries — they'll sync when you reconnect."}
          </p>
        </div>

        {syncMessage && (
          <div className="mb-4 rounded-xl bg-primary/10 px-4 py-3 text-center text-sm font-medium text-primary">
            {syncMessage}{" "}
            {showAppLink && (
              <Link href="/dashboard" className="underline">
                Open app
              </Link>
            )}
          </div>
        )}

        {meta === null ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center">
            <Wallet className="mx-auto mb-2 size-8 text-muted-foreground" />
            <p className="text-sm font-medium">Offline recording not set up yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Open the app once while online, then add a transaction — this
              device will remember your accounts for offline use.
            </p>
            <Link
              href="/dashboard"
              className="mt-4 inline-block rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Try again
            </Link>
          </div>
        ) : (
          <>
            {/* Sync status bar */}
            <div className="mb-4 flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">
                {pendingCount > 0
                  ? `${pendingCount} entr${pendingCount === 1 ? "y" : "ies"} saved on this device`
                  : "Nothing waiting to sync"}
                {failedCount > 0 && ` · ${failedCount} failed`}
                {savedCount > 0 && ` · ${savedCount} saved this session`}
              </p>
              {online && pendingCount > 0 && (
                <button
                  type="button"
                  onClick={() => void trySync()}
                  disabled={syncing}
                  className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-60"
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

            {/* Offline entry form */}
            <div className="rounded-2xl bg-card p-4 shadow-sm space-y-4">
              <div className="flex gap-2 rounded-xl bg-muted p-1">
                {(["INCOME", "EXPENSE"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setType(t);
                      setCategoryId("");
                    }}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors",
                      type === t
                        ? t === "INCOME"
                          ? "bg-income text-income-foreground shadow-sm"
                          : "bg-expense text-expense-foreground shadow-sm"
                        : "text-muted-foreground",
                    )}
                  >
                    {t === "INCOME" ? (
                      <TrendingUp className="size-4" />
                    ) : (
                      <TrendingDown className="size-4" />
                    )}
                    {t === "INCOME" ? "Income" : "Expense"}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Amount (MMK)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-4 h-12 text-lg font-bold num outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Account</label>
                <select
                  value={effectiveAccountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-border bg-background px-4 h-11 text-sm outline-none focus:border-primary"
                >
                  {meta.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-border bg-background px-4 h-11 text-sm outline-none focus:border-primary"
                >
                  <option value="">Select category…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Reason</label>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Lunch, Salary..."
                  className="w-full rounded-xl border border-border bg-background px-4 h-11 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-4 h-11 text-sm outline-none focus:border-primary"
                />
              </div>

              {formError && (
                <p className="text-xs text-expense">{formError}</p>
              )}

              <button
                type="button"
                onClick={() => void submit()}
                className={cn(
                  "w-full h-12 rounded-xl font-semibold",
                  type === "INCOME"
                    ? "bg-income text-income-foreground"
                    : "bg-expense text-expense-foreground",
                )}
              >
                Save Offline
              </button>
              <p className="text-center text-[11px] text-muted-foreground">
                Stored on this device and synced automatically when online.
              </p>
            </div>

            {/* Pending entries */}
            {items.length > 0 && (
              <div className="mt-4 rounded-2xl bg-card shadow-sm overflow-hidden">
                {items.slice(0, 10).map((item, index) => (
                  <div
                    key={item.clientId}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3",
                      index < Math.min(items.length, 10) - 1 &&
                        "border-b border-border",
                    )}
                  >
                    <div
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-xl",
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
                      <p className="text-sm font-medium truncate">
                        {item.reason}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {item.categoryName} · {item.date}
                      </p>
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
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
