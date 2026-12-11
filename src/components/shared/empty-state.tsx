import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-[1.5rem] border border-dashed border-border/80 bg-card/55 px-6 py-12 text-center backdrop-blur-xl",
        className,
      )}
    >
      {Icon ? (
        <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground shadow-[var(--shadow-material)]">
          <Icon className="size-4" strokeWidth={1.6} aria-hidden />
        </div>
      ) : null}
      <div className="space-y-1">
        <h2 className="font-heading text-base font-semibold">{title}</h2>
        {description ? (
          <p className="max-w-sm text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}
