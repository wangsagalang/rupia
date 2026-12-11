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

const ACCENT_DOT_CLASSES: Record<AccentStrip, string> = {
  none: "bg-border",
  forest: "bg-primary",
  sage: "bg-[var(--sage)]",
  income: "bg-[var(--income)]",
  expense: "bg-[var(--expense)]",
  warning: "bg-[var(--warning)]",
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
        "rounded-[1.5rem] border border-border/70 bg-card p-5 shadow-[var(--shadow-card)] transition-colors",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className={cn("size-1.5 rounded-full", ACCENT_DOT_CLASSES[accent])}
        />
        <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
      </div>
      <div className="mt-2.5 min-w-0 amount text-3xl leading-none tracking-[-0.045em] break-words text-foreground sm:text-[2rem]">
        {value}
      </div>
      {sublabel ? (
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          {sublabel}
        </p>
      ) : null}
    </div>
  );
}
