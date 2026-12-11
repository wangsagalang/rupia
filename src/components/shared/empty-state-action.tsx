import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EmptyStateActionProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
  className?: string;
}

export function EmptyStateAction({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  className,
}: EmptyStateActionProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[1.5rem] border border-dashed border-border/80 bg-card/55 px-6 py-10 text-center backdrop-blur-xl",
        className,
      )}
    >
      {icon ? (
        <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-muted text-primary shadow-[var(--shadow-material)]">
          {icon}
        </div>
      ) : null}
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      {actionLabel && onAction ? (
        <Button
          type="button"
          onClick={onAction}
          className="mt-4 min-h-11 px-4 text-sm"
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
