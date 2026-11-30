import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getOnboardingStatus } from "@/features/onboarding/server/onboarding";
import { LogOut, User, Palette, Calendar, Target, ChevronRight } from "lucide-react";
import Link from "next/link";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { ConfirmToggle } from "@/features/monthly-periods/components/confirm-toggle";
import { prisma } from "@/lib/prisma/client";
import { getYearMonthInAppTimeZone } from "@/lib/utils/date";

export const instant = false;
export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  const status = await getOnboardingStatus();
  if (!status.isComplete) redirect("/onboarding");

  const { year, month } = getYearMonthInAppTimeZone();
  const currentPeriod = await prisma.monthlyPeriod.findUnique({
    where: { userId_year_month: { userId: user.id, year, month } },
    include: {
      accountBalances: {
        select: { id: true, calculatedClosingBalance: true },
      },
    },
  });

  return (
    <div className="px-4 pt-5 pb-nav">
      <h1 className="text-xl font-bold mb-5">Settings</h1>

      {/* Profile */}
      <div className="rounded-2xl bg-card border border-border shadow-sm p-4 mb-5">
        <div className="flex items-center gap-4">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <User className="size-7" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold truncate">{user.name}</p>
            <p className="text-sm text-muted-foreground truncate">{user.email}</p>
          </div>
        </div>
      </div>

      {/* Sections */}
      <div className="space-y-3">
        {/* Theme */}
        <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
          <p className="px-4 pt-4 pb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Appearance</p>
          <div className="flex items-center justify-between px-4 py-3.5 border-t border-border">
            <div className="flex items-center gap-3">
              <Palette className="size-5 text-muted-foreground" />
              <span className="text-sm">Theme</span>
            </div>
            <ThemeToggle />
          </div>
        </div>

        {/* Manage */}
        <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
          <p className="px-4 pt-4 pb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Manage</p>
          <div className="flex items-center gap-3 px-4 py-3.5 border-t border-border">
            <Calendar className="size-5 text-muted-foreground" />
            <span className="flex-1 text-sm">Monthly Closing</span>
            {currentPeriod ? (
              <ConfirmToggle
                periodId={currentPeriod.id}
                confirmed={currentPeriod.status === "CONFIRMED"}
                balances={currentPeriod.accountBalances.map((ab) => ({
                  id: ab.id,
                  calculatedClosingBalance: ab.calculatedClosingBalance.toFixed(2),
                }))}
              />
            ) : (
              <span className="text-xs text-muted-foreground">No period yet</span>
            )}
          </div>
          <Link href="/accounts" className="flex items-center gap-3 px-4 py-3.5 border-t border-border active:bg-muted">
            <User className="size-5 text-muted-foreground" />
            <span className="flex-1 text-sm">Accounts</span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
          <Link href="/budgets" className="flex items-center gap-3 px-4 py-3.5 border-t border-border active:bg-muted">
            <Target className="size-5 text-muted-foreground" />
            <span className="flex-1 text-sm">Budgets</span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        </div>

        {/* Logout */}
        <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <LogOut className="size-5 text-expense" />
            <div className="flex-1">
              <LogoutButton />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
