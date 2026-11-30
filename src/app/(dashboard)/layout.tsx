import { requireSession } from "@/lib/auth/session";

export const instant = false;
import { BottomNav } from "@/components/navigation/bottom-nav";
import { AppToaster } from "@/components/app-toaster";
import { InstallPrompt } from "@/components/install-prompt";
import { OfflineSyncManager } from "@/components/offline-sync-manager";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireSession();

  return (
    <div className="flex min-h-svh flex-col bg-background">
      {/* Page content — padded bottom so content clears the bottom nav */}
      <main className="flex-1 pb-nav">
        {children}
      </main>

      {/* Fixed bottom navigation */}
      <BottomNav />

      {/* PWA install prompt */}
      <InstallPrompt />

      {/* Offline outbox sync */}
      <OfflineSyncManager />

      {/* Toast notifications */}
      <AppToaster />
    </div>
  );
}
