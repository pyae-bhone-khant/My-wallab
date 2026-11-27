import { requireSession } from "@/lib/auth/session";

export const instant = false;
import { BottomNav } from "@/components/navigation/bottom-nav";
import { Toaster } from "sonner";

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

      {/* Toast notifications */}
      <Toaster
        position="top-center"
        toastOptions={{
          className: "rounded-xl shadow-xl",
          duration: 3500,
        }}
      />
    </div>
  );
}
