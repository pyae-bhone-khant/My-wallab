"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  flushPendingTransactions,
  SYNC_REQUEST_EVENT,
} from "@/lib/offline/sync";

const FLUSH_INTERVAL_MS = 60_000;

// Mounted once in the dashboard layout: flushes the offline outbox on load,
// when the browser comes back online, when the tab becomes visible, on an
// explicit sync request, and on a slow interval as a safety net.
export function OfflineSyncManager() {
  const router = useRouter();
  const flushingRef = useRef(false);

  useEffect(() => {
    const run = async () => {
      if (flushingRef.current) return;
      flushingRef.current = true;
      try {
        const result = await flushPendingTransactions();
        if (result && (result.synced > 0 || result.rejected > 0)) {
          if (result.synced > 0) {
            toast.success(
              `Synced ${result.synced} offline transaction${result.synced === 1 ? "" : "s"}.`,
            );
            router.refresh();
          }
          if (result.rejected > 0) {
            toast.error(
              `${result.rejected} offline transaction${result.rejected === 1 ? "" : "s"} could not be synced — review them in Transactions.`,
            );
          }
        }
      } finally {
        flushingRef.current = false;
      }
    };

    void run();

    const onOnline = () => void run();
    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    const onSyncRequest = () => void run();

    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(SYNC_REQUEST_EVENT, onSyncRequest);
    const interval = setInterval(() => void run(), FLUSH_INTERVAL_MS);

    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(SYNC_REQUEST_EVENT, onSyncRequest);
      clearInterval(interval);
    };
  }, [router]);

  return null;
}
