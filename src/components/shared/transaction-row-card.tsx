import type { ReactNode } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { DateText } from "@/components/shared/date-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";

interface TransactionRowCardProps {
  title: string;
  subtitle?: string | null;
  categoryLabel?: string | null;
  accountLabel?: string | null;
  type: "income" | "expense" | "transfer" | string;
  amount: number;
  occurredOn: string | Date;
  currency?: string;
  actions?: ReactNode;
  className?: string;
}

export function TransactionRowCard({
  title,
  subtitle,
  categoryLabel,
  accountLabel,
  type,
  amount,
  occurredOn,
  currency = "IDR",
  actions,
  className,
}: TransactionRowCardProps) {
  const normalizedType = type.toLowerCase();
  const isIncome = normalizedType === "income";
  const isExpense = normalizedType === "expense";

  const badgeVariant = isIncome ? "income" : isExpense ? "expense" : "neutral";

  const typeLabel = isIncome
    ? "Pemasukan"
    : isExpense
      ? "Pengeluaran"
      : "Transfer";

  const amountTone = isIncome ? "income" : isExpense ? "expense" : "neutral";
  const withSign = isIncome || isExpense;
  const signedAmount = isExpense ? -Math.abs(amount) : Math.abs(amount);

  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-3 rounded-[1.25rem] border border-border/70 bg-card p-4 shadow-[var(--shadow-card)] transition-colors sm:flex-row sm:items-center",
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-medium text-foreground">
            {title}
          </p>
          <StatusBadge variant={badgeVariant}>{typeLabel}</StatusBadge>
          {categoryLabel ? (
            <StatusBadge variant="neutral">{categoryLabel}</StatusBadge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <DateText value={occurredOn} variant="medium" />
          {accountLabel ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{accountLabel}</span>
            </>
          ) : null}
          {subtitle ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{subtitle}</span>
            </>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <AmountText
          value={signedAmount}
          currency={currency}
          tone={amountTone}
          withSign={withSign}
          className="text-sm sm:text-base"
        />
        {actions ? (
          <div className="flex items-center gap-1.5">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}
