import type { ReactNode } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { DateText } from "@/components/shared/date-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";

export interface CalendarDayActivity {
  id: string;
  title: string;
  type?: "income" | "expense" | "transfer" | string | null;
  category?: string | null;
  amount: number;
  currency?: string;
}

interface CalendarDayDetailCardProps {
  selectedDate: string | Date;
  activities: CalendarDayActivity[];
  currency?: string;
  footerAction?: ReactNode;
  className?: string;
}

export function CalendarDayDetailCard({
  selectedDate,
  activities,
  currency = "IDR",
  footerAction,
  className,
}: CalendarDayDetailCardProps) {
  const dayNet = activities.reduce((acc, item) => {
    const t = (item.type ?? "").toLowerCase();
    const amt = Math.abs(item.amount || 0);
    if (t === "income") return acc + amt;
    if (t === "expense") return acc - amt;
    return acc;
  }, 0);

  return (
    <section
      aria-label="Rincian aktivitas tanggal"
      className={cn(
        "rounded-[1.5rem] border border-border/70 bg-card p-5 text-card-foreground shadow-[var(--shadow-card)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <p className="text-xs text-muted-foreground">
            Aktivitas pada tanggal
          </p>
          <h2 className="text-sm font-semibold text-foreground sm:text-base">
            <DateText
              value={selectedDate}
              variant="long"
              className="font-semibold text-foreground"
            />
          </h2>
        </div>

        <div className="text-right">
          <p className="text-[11px] text-muted-foreground">Selisih hari</p>
          <AmountText
            value={dayNet}
            currency={currency}
            tone="auto"
            withSign
            className="text-sm"
          />
        </div>
      </div>

      {activities.length === 0 ? (
        <p className="py-8 text-center text-xs text-muted-foreground">
          Tidak ada transaksi di tanggal ini.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {activities.map((item) => {
            const normalized = (item.type ?? "").toLowerCase();
            const isIncome = normalized === "income";
            const isExpense = normalized === "expense";
            const signedAmount = isExpense
              ? -Math.abs(item.amount)
              : Math.abs(item.amount);

            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 py-2.5 text-xs sm:text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-medium text-foreground">
                      {item.title}
                    </span>
                    {isIncome ? (
                      <StatusBadge variant="income">Pemasukan</StatusBadge>
                    ) : isExpense ? (
                      <StatusBadge variant="expense">Pengeluaran</StatusBadge>
                    ) : null}
                  </div>
                  {item.category ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {item.category}
                    </p>
                  ) : null}
                </div>

                <AmountText
                  value={signedAmount}
                  currency={item.currency ?? currency}
                  tone={isIncome ? "income" : isExpense ? "expense" : "neutral"}
                  withSign={isIncome || isExpense}
                  className="shrink-0"
                />
              </li>
            );
          })}
        </ul>
      )}

      {footerAction ? (
        <div className="mt-4 border-t border-border pt-3">{footerAction}</div>
      ) : null}
    </section>
  );
}
