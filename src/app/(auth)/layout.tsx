import { redirect } from "next/navigation";
import { Toaster } from "sonner";
import { getSession } from "@/lib/auth/session";

export const instant = false;

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-background p-4 pt-safe">
      {/* App logo / wordmark */}
      <div className="mb-8 flex flex-col items-center gap-3">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="size-8"
            aria-hidden="true"
          >
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
          </svg>
        </div>
        <div className="text-center">
          <h1 className="text-xl font-bold tracking-tight">Wallet</h1>
          <p className="text-xs text-muted-foreground">Personal Money Tracker</p>
        </div>
      </div>

      <div className="w-full max-w-sm">{children}</div>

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
