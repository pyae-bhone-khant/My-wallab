"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { TransferForm } from "@/features/transfers/components/transfer-form";

interface Account {
  id: string;
  name: string;
  currentBalance: string;
}

interface NewTransferPanelProps {
  accounts: Account[];
}

export function NewTransferPanel({ accounts }: NewTransferPanelProps) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow active:opacity-80"
        aria-label="New transfer"
      >
        <Plus className="size-5" />
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      {/* Sheet header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-4 pt-safe">
        <h2 className="text-lg font-bold">New Transfer</h2>
        <button
          onClick={() => setOpen(false)}
          className="flex size-9 items-center justify-center rounded-xl hover:bg-muted text-muted-foreground"
          aria-label="Close"
        >
          <X className="size-5" />
        </button>
      </div>

      {/* Scrollable form body */}
      <div className="flex-1 overflow-y-auto px-4 py-5 pb-nav">
        <TransferForm
          accounts={accounts}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </div>
    </div>
  );
}
