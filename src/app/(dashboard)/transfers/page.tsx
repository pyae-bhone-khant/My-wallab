import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { listCurrentUserTransfers } from "@/features/transfers/server/transfer-service";
import { getAccountsWithCurrentBalance } from "@/features/reports/server/reports-service";
import { formatMMK } from "@/lib/utils/money";
import { NewTransferPanel } from "@/features/transfers/components/new-transfer-panel";
import { DeleteTransferButton } from "@/features/transfers/components/delete-transfer-button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Transfers" };
export const instant = false;

const monthNames = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function formatDisplayDate(dateStr: string) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return `${day} ${monthNames[(month ?? 1) - 1]} ${year}`;
}

export default async function TransfersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;

  const [{ transfers, pagination }, accounts] = await Promise.all([
    listCurrentUserTransfers({
      page: params.page ? parseInt(params.page, 10) : 1,
      pageSize: 20,
      accountId: params.accountId,
      from: params.from,
      to: params.to,
    }),
    getAccountsWithCurrentBalance(),
  ]);

  // Total transferred this page (for display only — not meaningful financially)
  const pageTotal = transfers.reduce(
    (sum, t) => sum + parseFloat(t.amount),
    0,
  );

  return (
    <div className="px-4 pt-5">
      {/* ── Header ─────────────────────────── */}
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Transfers</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {pagination.total} transfer{pagination.total !== 1 ? "s" : ""} total
          </p>
        </div>
        <NewTransferPanel accounts={accounts} />
      </div>

      {/* ── Explanation banner ──────────────── */}
      <div className="mb-5 flex items-start gap-3 rounded-2xl bg-transfer-muted px-4 py-3 text-transfer">
        <ArrowRight className="mt-0.5 size-4 shrink-0" />
        <p className="text-xs leading-relaxed">
          Transfers move money between your accounts. They are{" "}
          <strong>not counted as income or expense</strong>, so your total
          balance stays the same.
        </p>
      </div>

      {/* ── Transfer list ───────────────────── */}
      {transfers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-transfer-muted text-transfer">
            <ArrowRight className="size-6" />
          </div>
          <p className="text-sm font-semibold">No transfers yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tap the{" "}
            <span className="font-medium text-foreground">+</span> button to
            move money between your accounts.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-card shadow-sm overflow-hidden">
          {transfers.map((transfer, index) => (
            <div
              key={transfer.id}
              className={cn(
                "flex items-center gap-3 px-4 py-4",
                index < transfers.length - 1 && "border-b border-border",
              )}
            >
              {/* Arrow icon */}
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-transfer-muted text-transfer">
                <ArrowRight className="size-4" />
              </div>

              {/* From → To + date + note */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-semibold truncate">
                    {transfer.fromAccount.name}
                  </span>
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="text-sm font-semibold truncate">
                    {transfer.toAccount.name}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {formatDisplayDate(transfer.date)}
                  {transfer.note && (
                    <span> · {transfer.note}</span>
                  )}
                </p>
              </div>

              {/* Amount */}
              <div className="text-right shrink-0">
                <p className="text-sm font-bold num text-transfer">
                  {formatMMK(transfer.amount)}
                </p>
                <p className="text-[10px] text-muted-foreground">MMK</p>
              </div>

              {/* Delete button */}
              <DeleteTransferButton
                transferId={transfer.id}
                fromAccount={transfer.fromAccount.name}
                toAccount={transfer.toAccount.name}
                amount={transfer.amount}
              />
            </div>
          ))}
        </div>
      )}

      {/* ── Page summary ────────────────────── */}
      {transfers.length > 0 && (
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-card px-4 py-3 shadow-sm">
          <p className="text-xs text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
          </p>
          <p className="text-xs font-semibold num text-transfer">
            {formatMMK(pageTotal)} MMK moved
          </p>
        </div>
      )}

      {/* ── Pagination ──────────────────────── */}
      {pagination.totalPages > 1 && (
        <div className="mt-4 flex justify-center gap-3">
          {pagination.page > 1 && (
            <Link
              href={`/transfers?page=${pagination.page - 1}`}
              className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium active:opacity-80"
            >
              <ChevronLeft className="size-4" />
              Previous
            </Link>
          )}
          {pagination.page < pagination.totalPages && (
            <Link
              href={`/transfers?page=${pagination.page + 1}`}
              className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium active:opacity-80"
            >
              Next
              <ChevronRight className="size-4" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
