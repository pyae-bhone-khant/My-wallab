"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface LogoutButtonProps {
  className?: string;
  iconOnly?: boolean;
}

export function LogoutButton({ className, iconOnly = true }: LogoutButtonProps) {
  const router = useRouter();

  async function handleLogout() {
    try {
      await authClient.signOut();
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  }

  return (
    <button
      onClick={handleLogout}
      aria-label="Sign out"
      className={cn(
        "flex items-center gap-2 rounded-xl p-2.5 text-sm font-medium transition-colors",
        "bg-white/15 text-hero-foreground active:bg-white/25",
        !iconOnly && "px-4",
        className,
      )}
    >
      <LogOut className="size-4" />
      {!iconOnly && <span>Sign out</span>}
    </button>
  );
}
