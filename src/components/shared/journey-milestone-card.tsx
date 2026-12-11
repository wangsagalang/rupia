import type { ReactNode } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { DateText } from "@/components/shared/date-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { StatusProgress } from "@/components/shared/status-progress";
import { cn } from "@/lib/utils";

interface JourneyMilestoneCardProps {
  title: string;
  description?: string | null;
  currentAmount: number;
  targetAmount: number;
  currency?: string;
  targetDate?: string | Date | null;
  badgeText?: string | null;
  actionSlot?: ReactNode;
  className?: string;
}

export function JourneyMilestoneCard({
  title,
  description,
  currentAmount,
  targetAmount,
  currency = "IDR",
  targetDate,
  badgeText,
  actionSlot,
  className,
}: JourneyMilestoneCardProps) {
  const remaining = Math.max(0, targetAmount - currentAmount);
  const completed = targetAmount > 0 && currentAmount >= targetAmount;

  return (
    <article
      className={cn(
        "space-y-4 rounded-[1.5rem] border border-border/70 bg-card p-5 text-card-foreground shadow-[var(--shadow-card)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-foreground">
              {title}
            </h3>
            {completed ? (
              <StatusBadge variant="income">Tercapai</StatusBadge>
            ) : badgeText ? (
              <StatusBadge variant="sage">{badgeText}</StatusBadge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            {description ? <span>{description}</span> : null}
            {targetDate ? (
              <>
                {description ? <span aria-hidden="true">·</span> : null}
                <span>
                  Target <DateText value={targetDate} variant="medium" />
                </span>
              </>
            ) : null}
          </div>
        </div>

        {actionSlot ? <div className="shrink-0">{actionSlot}</div> : null}
      </div>

      <StatusProgress
        current={currentAmount}
        target={targetAmount}
        showBadge={false}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">
          Terkumpul:{" "}
          <AmountText
            value={currentAmount}
            currency={currency}
            tone="income"
            className="text-xs"
          />
        </span>
        <span className="text-muted-foreground">
          Kurang:{" "}
          <AmountText
            value={remaining}
            currency={currency}
            className="text-xs text-foreground"
          />
        </span>
      </div>
    </article>
  );
}
