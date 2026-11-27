import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { NewAccountForm } from "@/features/accounts/components/new-account-form";

export const metadata: Metadata = { title: "New Account" };

export default function NewAccountPage() {
  return (
    <div className="px-4 pt-5 pb-nav">
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/accounts"
          className="flex size-9 items-center justify-center rounded-xl border border-border bg-card active:opacity-80"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="text-xl font-bold">New Account</h1>
      </div>
      <NewAccountForm />
    </div>
  );
}
