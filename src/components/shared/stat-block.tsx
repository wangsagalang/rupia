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
  none: "border-t-border",
  forest: "border-t-primary",
  sage: "border-t-[var(--sage)]",
  income: "border-t-[var(--income)]",
  expense: "border-t-[var(--expense)]",
  warning: "border-t-[var(--warning)]",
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
        "rounded-md border border-t-2 border-border bg-card px-4 py-4 transition-colors",
        ACCENT_TOP_CLASSES[accent],
        className,
      )}
    >
      <p className="text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        {label}
      </p>
      <div className="mt-2 min-w-0 amount text-2xl leading-tight tracking-tight break-words text-foreground sm:text-3xl">
        {value}
      </div>
      {sublabel ? (
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
          {sublabel}
        </p>
      ) : null}
    </div>
  );
}
