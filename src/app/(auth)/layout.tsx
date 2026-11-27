import Image from "next/image";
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
        <Image
          src="/logo.png"
          alt="Wallet logo"
          width={56}
          height={56}
          priority
          className="size-14 rounded-2xl object-contain"
        />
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
