import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SettingsSectionCardProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function SettingsSectionCard({
  title,
  description,
  children,
  footer,
  className,
}: SettingsSectionCardProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        "rounded-[1.5rem] border border-border/70 bg-card p-5 text-card-foreground shadow-[var(--shadow-card)] sm:p-6",
        className,
      )}
    >
      <div className="border-b border-border pb-3.5">
        <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
          {title}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>

      <div className="space-y-4 pt-4">{children}</div>

      {footer ? (
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
          {footer}
        </div>
      ) : null}
    </section>
  );
}
