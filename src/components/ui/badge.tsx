import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "income" | "expense" | "transfer" | "outline" | "muted";

interface BadgeProps extends React.ComponentProps<"span"> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: "bg-primary/10 text-primary",
  income: "bg-income-muted text-income",
  expense: "bg-expense-muted text-expense",
  transfer: "bg-transfer-muted text-transfer",
  outline: "border border-border text-foreground",
  muted: "bg-muted text-muted-foreground",
};

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
