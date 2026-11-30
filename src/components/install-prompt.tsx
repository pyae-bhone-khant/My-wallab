"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "pwa-install-dismissed-at";
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function recentlyDismissed(): boolean {
  const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
  return at > 0 && Date.now() - at < DISMISS_TTL_MS;
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isSafari =
    /safari/i.test(ua) && !/chrome|crios|fxios|edgios|opr|android/i.test(ua);
  return isIos && isSafari;
}

export function InstallPrompt() {
  const [state, setState] = useState<"hidden" | "prompt" | "ios">(() => {
    if (typeof window === "undefined") return "hidden";
    if (isStandalone() || recentlyDismissed()) return "hidden";
    return isIosSafari() ? "ios" : "hidden";
  });
  const deferredRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (state !== "hidden" || isStandalone() || recentlyDismissed()) return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredRef.current = e as BeforeInstallPromptEvent;
      setState("prompt");
    };
    const onInstalled = () => setState("hidden");

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [state]);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setState("hidden");
  };

  const install = async () => {
    const evt = deferredRef.current;
    if (!evt) return;
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    if (outcome === "accepted") setState("hidden");
    deferredRef.current = null;
  };

  if (state === "hidden") return null;

  return (
    <div
      role="dialog"
      aria-label="Install app"
      className={cn(
        "fixed inset-x-4 z-50 mx-auto max-w-md",
        "bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))]",
        "rounded-2xl border border-border bg-card p-4 shadow-lg",
        "flex items-start gap-3",
      )}
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        {state === "ios" ? <Share className="size-5" /> : <Download className="size-5" />}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">
          {state === "ios" ? "Add Wallet to Home Screen" : "Install Wallet"}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {state === "ios"
            ? "Tap the Share button, then choose “Add to Home Screen”."
            : "Get quick access and offline support — no app store needed."}
        </p>

        <div className="mt-3 flex items-center gap-2">
          {state === "prompt" ? (
            <>
              <Button size="sm" onClick={install}>
                <Download />
                Install
              </Button>
              <Button size="sm" variant="ghost" onClick={dismiss}>
                Not now
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={dismiss}>
              Got it
            </Button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
