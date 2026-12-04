import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type BadgeVariant =
  | "sage"
  | "forest"
  | "income"
  | "expense"
  | "warning"
  | "neutral";

interface StatusBadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  sage: "bg-accent text-accent-foreground border-accent/40",
  forest: "bg-primary text-primary-foreground border-primary",
  income:
    "bg-[var(--income-soft)] text-[var(--income)] border-[var(--income)]/20",
  expense:
    "bg-[var(--expense-soft)] text-[var(--expense)] border-[var(--expense)]/20",
  warning:
    "bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/25",
  neutral: "bg-secondary text-secondary-foreground border-border",
};

export function StatusBadge({
  variant = "neutral",
  children,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium",
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
