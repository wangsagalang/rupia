import type { ReactNode } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";

interface AccountSummaryCardProps {
  name: string;
  typeLabel?: string | null;
  currentBalance: number;
  initialBalance?: number | null;
  currency?: string;
  isArchived?: boolean;
  actions?: ReactNode;
  className?: string;
}

export function AccountSummaryCard({
  name,
  typeLabel,
  currentBalance,
  initialBalance,
  currency = "IDR",
  isArchived = false,
  actions,
  className,
}: AccountSummaryCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-4 rounded-[1.5rem] border border-border/70 bg-card p-5 shadow-[var(--shadow-card)] transition-colors sm:flex-row sm:items-center",
        isArchived && "opacity-75",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-sm font-semibold text-foreground">
            {name}
          </h3>
          {typeLabel ? (
            <StatusBadge variant="neutral">{typeLabel}</StatusBadge>
          ) : null}
          {isArchived ? (
            <StatusBadge variant="warning">Diarsipkan</StatusBadge>
          ) : (
            <StatusBadge variant="sage">Aktif</StatusBadge>
          )}
        </div>

        {typeof initialBalance === "number" &&
        Number.isFinite(initialBalance) ? (
          <p className="text-xs text-muted-foreground">
            Saldo awal:{" "}
            <AmountText
              value={initialBalance}
              currency={currency}
              className="text-xs font-normal text-muted-foreground"
            />
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <div className="text-left sm:text-right">
          <p className="text-[11px] text-muted-foreground">Saldo berjalan</p>
          <AmountText
            value={currentBalance}
            currency={currency}
            className="text-sm sm:text-base"
          />
        </div>
        {actions ? (
          <div className="flex items-center gap-1.5">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}
