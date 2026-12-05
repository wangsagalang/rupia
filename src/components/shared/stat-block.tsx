import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type AccentStrip =
  "none" | "forest" | "sage" | "income" | "expense" | "warning";

interface StatBlockProps {
  label: string;
  value: ReactNode;
  sublabel?: string;
  accent?: AccentStrip;
  className?: string;
}

const ACCENT_TOP_CLASSES: Record<AccentStrip, string> = {
  none: "",
  forest: "border-t-2 border-t-primary",
  sage: "border-t-2 border-t-accent",
  income: "border-t-2 border-t-[var(--income)]",
  expense: "border-t-2 border-t-[var(--expense)]",
  warning: "border-t-2 border-t-[var(--warning)]",
};

export function StatBlock({
  label,
  value,
  sublabel,
  accent = "none",
  className,
}: StatBlockProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-4 transition-colors",
        ACCENT_TOP_CLASSES[accent],
        className,
      )}
    >
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1.5 min-w-0 truncate text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
        {value}
      </div>
      {sublabel ? (
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {sublabel}
        </p>
      ) : null}
    </div>
  );
}
