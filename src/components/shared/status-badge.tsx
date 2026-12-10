import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type BadgeVariant =
  "sage" | "forest" | "income" | "expense" | "warning" | "neutral";

interface StatusBadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  sage: "bg-accent text-accent-foreground border-accent-foreground/15",
  forest: "bg-primary text-primary-foreground border-primary",
  income:
    "bg-[var(--income-soft)] text-[var(--income)] border-[var(--income)]/20",
  expense:
    "bg-[var(--expense-soft)] text-[var(--expense)] border-[var(--expense)]/20",
  warning:
    "bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/25",
  neutral: "bg-secondary text-secondary-foreground border-border",
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  sage: "bg-accent-foreground/60",
  forest: "bg-primary-foreground/70",
  income: "bg-[var(--income)]",
  expense: "bg-[var(--expense)]",
  warning: "bg-[var(--warning)]",
  neutral: "bg-muted-foreground/60",
};

export function StatusBadge({
  variant = "neutral",
  children,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase",
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      <span
        aria-hidden
        className={cn("size-1 rounded-full", DOT_CLASSES[variant])}
      />
      {children}
    </span>
  );
}
