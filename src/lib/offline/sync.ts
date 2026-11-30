import {
  listPendingTransactions,
  removePendingTransaction,
  updatePendingTransaction,
} from "@/lib/offline/outbox";

export const SYNC_CHANGED_EVENT = "wallet:sync-changed";
export const SYNC_REQUEST_EVENT = "wallet:sync-requested";

export function isOnline(): boolean {
  return typeof navigator === "undefined" || navigator.onLine;
}

export function notifySyncChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SYNC_CHANGED_EVENT));
  }
}

type SyncItemResult =
  | { clientId: string; status: "created" | "duplicate" }
  | { clientId: string; status: "rejected"; error: string };

export interface FlushResult {
  synced: number;
  rejected: number;
}

function toSyncPayload(item: {
  clientId: string;
  type: "INCOME" | "EXPENSE";
  accountId: string;
  categoryId: string;
  amount: string;
  reason: string;
  date: string;
}) {
  return {
    clientId: item.clientId,
    type: item.type,
    accountId: item.accountId,
    categoryId: item.categoryId,
    amount: item.amount,
    reason: item.reason,
    date: item.date,
  };
}

// Pushes queued offline transactions to the server. Returns null when the
// flush could not run (offline or unreachable) — the queue is left intact.
// Rejected items are kept in the outbox marked "failed" so financial data is
// never silently dropped; the user can review and discard them.
export async function flushPendingTransactions(): Promise<FlushResult | null> {
  if (!isOnline() || typeof indexedDB === "undefined") {
    return null;
  }

  const items = await listPendingTransactions();
  const pending = items.filter((item) => item.status === "pending");

  if (pending.length === 0) {
    return { synced: 0, rejected: 0 };
  }

  let response: Response;
  try {
    response = await fetch("/api/sync/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: pending.map(toSyncPayload) }),
    });
  } catch {
    return null;
  }

  if (!response.ok) {
    if (response.status === 400) {
      // The payload itself is invalid — retrying will never succeed, so park
      // the items as failed instead of looping forever.
      for (const item of pending) {
        await updatePendingTransaction(item.clientId, (existing) => ({
          ...existing,
          status: "failed",
          error: "The server rejected this entry as invalid.",
          attempts: existing.attempts + 1,
        }));
      }
      notifySyncChanged();
      return { synced: 0, rejected: pending.length };
    }
    // 401/403/5xx: keep everything pending and retry on the next trigger.
    return null;
  }

  const body = (await response.json()) as { results?: SyncItemResult[] };
  const results = body.results ?? [];
  const byClientId = new Map(results.map((result) => [result.clientId, result]));

  let synced = 0;
  let rejected = 0;

  for (const item of pending) {
    const result = byClientId.get(item.clientId);

    if (!result) continue;

    if (result.status === "created" || result.status === "duplicate") {
      await removePendingTransaction(item.clientId);
      synced += 1;
      continue;
    }

    if (result.status === "rejected") {
      const message = result.error;
      await updatePendingTransaction(item.clientId, (existing) => ({
        ...existing,
        status: "failed",
        error: message,
        attempts: existing.attempts + 1,
      }));
      rejected += 1;
    }
  }

  notifySyncChanged();
  return { synced, rejected };
}
