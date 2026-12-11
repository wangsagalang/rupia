import type { ReactNode } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { DateText } from "@/components/shared/date-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { StatusProgress } from "@/components/shared/status-progress";
import { cn } from "@/lib/utils";

interface BudgetGoalCardProps {
  title: string;
  subtitle?: string | null;
  currentAmount: number;
  targetAmount: number;
  currency?: string;
  targetDate?: string | Date | null;
  statusLabel?: string | null;
  isInactive?: boolean;
  actions?: ReactNode;
  className?: string;
}

export function BudgetGoalCard({
  title,
  subtitle,
  currentAmount,
  targetAmount,
  currency = "IDR",
  targetDate,
  statusLabel,
  isInactive = false,
  actions,
  className,
}: BudgetGoalCardProps) {
  const remaining = Math.max(0, targetAmount - currentAmount);

  return (
    <div
      className={cn(
        "space-y-4 rounded-[1.5rem] border border-border/70 bg-card p-5 shadow-[var(--shadow-card)]",
        isInactive && "opacity-75",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-foreground">
              {title}
            </h3>
            {statusLabel ? (
              <StatusBadge variant={isInactive ? "warning" : "neutral"}>
                {statusLabel}
              </StatusBadge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {subtitle ? <span>{subtitle}</span> : null}
            {targetDate ? (
              <>
                {subtitle ? <span aria-hidden="true">·</span> : null}
                <span>
                  Target <DateText value={targetDate} variant="medium" />
                </span>
              </>
            ) : null}
          </div>
        </div>

        {actions ? (
          <div className="flex items-center gap-1.5">{actions}</div>
        ) : null}
      </div>

      <StatusProgress current={currentAmount} target={targetAmount} />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
        <span className="text-muted-foreground">
          Tercapai:{" "}
          <AmountText
            value={currentAmount}
            currency={currency}
            className="text-xs text-foreground"
          />
        </span>
        <span className="text-muted-foreground">
          Sisa:{" "}
          <AmountText
            value={remaining}
            currency={currency}
            className="text-xs text-foreground"
          />
        </span>
      </div>
    </div>
  );
}
