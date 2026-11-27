export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary text-3xl">
        💰
      </div>
      <h1 className="text-xl font-bold">You&apos;re offline</h1>
      <p className="text-sm text-muted-foreground max-w-xs">
        No internet connection. Your financial data is safe on the server and will be available when you reconnect.
      </p>
      <a
        href="/dashboard"
        className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
      >
        Try again
      </a>
    </div>
  );
}
