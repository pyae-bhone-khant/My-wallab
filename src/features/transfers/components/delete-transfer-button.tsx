"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DeleteTransferButtonProps {
  transferId: string;
  fromAccount: string;
  toAccount: string;
  amount: string;
}

export function DeleteTransferButton({
  transferId,
  fromAccount,
  toAccount,
  amount,
}: DeleteTransferButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    setLoading(true);
    try {
      const res = await fetch(`/api/transfers/${transferId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        toast.error(data.error ?? "Could not delete transfer.");
        return;
      }

      toast.success("Transfer deleted", {
        description: `${fromAccount} → ${toAccount} reversed.`,
      });
      router.refresh();
    } catch {
      toast.error("Unable to delete transfer. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button
          className="flex size-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive active:scale-95 transition-all"
          aria-label="Delete transfer"
          disabled={loading}
        >
          <Trash2 className="size-4" />
        </button>
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete transfer?</AlertDialogTitle>
          <AlertDialogDescription>
            This will reverse the{" "}
            <span className="font-semibold text-foreground">
              {Number(amount).toLocaleString()} MMK
            </span>{" "}
            transfer from{" "}
            <span className="font-semibold text-foreground">{fromAccount}</span>{" "}
            to{" "}
            <span className="font-semibold text-foreground">{toAccount}</span>{" "}
            and recalculate both account balances. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Keep it</AlertDialogCancel>
          <AlertDialogAction
            className={cn(buttonVariants({ variant: "destructive" }))}
            onClick={handleDelete}
            disabled={loading}
          >
            {loading ? "Deleting…" : "Delete transfer"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
