import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getOnboardingStatus } from "@/features/onboarding/server/onboarding";
import { listCurrentUserAccounts } from "@/features/accounts/server/account-service";
import { prisma } from "@/lib/prisma/client";
import { TransactionForm } from "@/features/transactions/components/transaction-form";

export const instant = false;
export const metadata: Metadata = { title: "New Transaction" };

export default async function NewTransactionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await getCurrentUser();
  const status = await getOnboardingStatus(user.id);
  if (!status.isComplete) redirect("/onboarding");

  const params = await searchParams;
  const defaultType = params.type === "EXPENSE" ? "EXPENSE" : "INCOME";

  const [accounts, categories] = await Promise.all([
    listCurrentUserAccounts(),
    prisma.category.findMany({
      where: { userId: user.id },
      orderBy: [{ type: "asc" }, { name: "asc" }],
      select: { id: true, name: true, type: true },
    }),
  ]);

  return (
    <div className="px-4 pt-5 pb-nav">
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/transactions"
          className="flex size-9 items-center justify-center rounded-xl border border-border bg-card active:opacity-80"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="text-xl font-bold">New Transaction</h1>
      </div>

      <TransactionForm
        accounts={accounts.map((a) => ({ id: a.id, name: a.name, type: a.type }))}
        categories={categories}
        defaultType={defaultType}
      />
    </div>
  );
}
