"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  CreditCard,
  ArrowLeftRight,
  BarChart3,
  Settings2,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", icon: Home, label: "Home" },
  { href: "/transactions", icon: CreditCard, label: "Txns" },
  { href: "/transfers", icon: ArrowLeftRight, label: "Transfer" },
  { href: "/reports", icon: BarChart3, label: "Reports" },
  { href: "/settings", icon: Settings2, label: "Settings" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main navigation"
      className={cn(
        "fixed bottom-0 inset-x-0 z-40",
        "flex h-16 items-center justify-around",
        "border-t border-nav-border bg-nav",
        "pb-safe",
      )}
    >
      {navItems.map(({ href, icon: Icon, label }) => {
        const isActive =
          href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(href);

        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-1 py-2",
              "text-nav-foreground transition-colors",
              isActive && "text-nav-active",
            )}
          >
            <div
              className={cn(
                "relative flex items-center justify-center rounded-xl p-1.5 transition-all duration-150",
                isActive && "bg-nav-active/15",
              )}
            >
              <Icon
                className={cn(
                  "size-5 transition-transform duration-150",
                  isActive && "scale-110",
                )}
                strokeWidth={isActive ? 2.5 : 2}
              />
            </div>
            <span
              className={cn(
                "text-[10px] font-medium leading-none",
                isActive ? "text-nav-active" : "text-nav-foreground",
              )}
            >
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
