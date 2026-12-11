"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface MobileActionDockItem {
  key: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
  onClick: () => void;
}

interface MobileActionDockProps {
  items: MobileActionDockItem[];
  primaryAction?: {
    label: string;
    icon: ReactNode;
    onClick: () => void;
  };
  className?: string;
}

export function MobileActionDock({
  items,
  primaryAction,
  className,
}: MobileActionDockProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-around gap-1 px-2 py-1.5",
        className,
      )}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          aria-current={item.active ? "page" : undefined}
          onClick={item.onClick}
          className={cn(
            "flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-medium transition-[color,background-color,transform] duration-[var(--duration-press)] ease-[var(--ease-press)] active:scale-[0.97]",
            item.active
              ? "bg-secondary font-semibold text-primary"
              : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
          )}
        >
          <span
            className="flex h-5 w-5 items-center justify-center"
            aria-hidden="true"
          >
            {item.icon}
          </span>
          <span className="truncate">{item.label}</span>
        </button>
      ))}

      {primaryAction ? (
        <button
          type="button"
          aria-label={primaryAction.label}
          onClick={primaryAction.onClick}
          className="mx-1 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-xs transition-[background-color,transform] duration-[var(--duration-press)] ease-[var(--ease-press)] hover:bg-primary/90 active:scale-[0.97]"
        >
          <span
            className="flex h-4 w-4 items-center justify-center"
            aria-hidden="true"
          >
            {primaryAction.icon}
          </span>
          <span className="xs:inline hidden sm:inline">
            {primaryAction.label}
          </span>
        </button>
      ) : null}
    </div>
  );
}
