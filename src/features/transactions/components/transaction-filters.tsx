"use client";

import { Filter } from "lucide-react";
import {
  DialogClose,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface TransactionFiltersProps {
  accounts: { id: string; name: string }[];
  categories: { id: string; name: string }[];
  values: {
    type?: string;
    accountId?: string;
    categoryId?: string;
    from?: string;
    to?: string;
    search?: string;
  };
}

const fieldClassName =
  "h-11 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function TransactionFilters({
  accounts,
  categories,
  values,
}: TransactionFiltersProps) {
  const hasActiveFilters = Object.values(values).some(Boolean);
  const omitEmptyFilters = (event: React.FormEvent<HTMLFormElement>) => {
    for (const element of event.currentTarget.elements) {
      if (
        (element instanceof HTMLInputElement ||
          element instanceof HTMLSelectElement) &&
        !element.value
      ) {
        element.disabled = true;
      }
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Filter"
          className="relative flex size-10 items-center justify-center rounded-xl border border-border bg-card active:opacity-80"
        >
          <Filter
            className={`size-4 ${hasActiveFilters ? "text-primary" : "text-muted-foreground"}`}
          />
          <span className="sr-only">Filter</span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Filter transactions</DialogTitle>
          <DialogDescription>
            Narrow the list by type, account, category, date, or description.
          </DialogDescription>
        </DialogHeader>
        <form
          action="/transactions"
          method="get"
          onSubmit={omitEmptyFilters}
          className="space-y-4 p-6"
        >
          <div>
            <label htmlFor="transaction-search" className="mb-1.5 block text-sm font-medium">
              Search
            </label>
            <input
              id="transaction-search"
              name="search"
              type="search"
              defaultValue={values.search}
              placeholder="Search descriptions..."
              maxLength={100}
              className={fieldClassName}
            />
          </div>
          <div>
            <label htmlFor="transaction-type" className="mb-1.5 block text-sm font-medium">
              Type
            </label>
            <select
              id="transaction-type"
              name="type"
              defaultValue={values.type ?? ""}
              className={fieldClassName}
            >
              <option value="">All types</option>
              <option value="INCOME">Income</option>
              <option value="EXPENSE">Expense</option>
            </select>
          </div>
          <div>
            <label htmlFor="transaction-account" className="mb-1.5 block text-sm font-medium">
              Account
            </label>
            <select
              id="transaction-account"
              name="accountId"
              defaultValue={values.accountId ?? ""}
              className={fieldClassName}
            >
              <option value="">All accounts</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="transaction-category" className="mb-1.5 block text-sm font-medium">
              Category
            </label>
            <select
              id="transaction-category"
              name="categoryId"
              defaultValue={values.categoryId ?? ""}
              className={fieldClassName}
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="transaction-from" className="mb-1.5 block text-sm font-medium">
                From
              </label>
              <input
                id="transaction-from"
                name="from"
                type="date"
                defaultValue={values.from}
                className={fieldClassName}
              />
            </div>
            <div>
              <label htmlFor="transaction-to" className="mb-1.5 block text-sm font-medium">
                To
              </label>
              <input
                id="transaction-to"
                name="to"
                type="date"
                defaultValue={values.to}
                className={fieldClassName}
              />
            </div>
          </div>
          <DialogFooter className="p-0 pt-2">
            <DialogClose asChild>
              <Button asChild variant="outline">
                <Link href="/transactions">Clear</Link>
              </Button>
            </DialogClose>
            <Button type="submit">Apply filters</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
