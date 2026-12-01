"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Sun, Moon, Monitor } from "lucide-react";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <div className="flex gap-1 rounded-xl bg-muted p-1">
      {[
        { value: "light", icon: Sun },
        { value: "system", icon: Monitor },
        { value: "dark", icon: Moon },
      ].map(({ value, icon: Icon }) => (
        <button
          key={value}
          onClick={() => setTheme(value)}
          className={`flex size-8 items-center justify-center rounded-lg transition-colors ${
            mounted && theme === value
              ? "bg-background shadow text-foreground"
              : "text-muted-foreground"
          }`}
          aria-label={value}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}
