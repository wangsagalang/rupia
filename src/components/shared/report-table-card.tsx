import type { ReactNode } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { DateText } from "@/components/shared/date-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";

export interface ReportTableRow {
  id: string;
  date: string | Date;
  title: string;
  category?: string | null;
  account?: string | null;
  type?: "income" | "expense" | "transfer" | string | null;
  amount: number;
  currency?: string;
}

interface ReportTableCardProps {
  title: string;
  subtitle?: string;
  rows: ReportTableRow[];
  exportAction?: ReactNode;
  emptyMessage?: string;
  className?: string;
}

export function ReportTableCard({
  title,
  subtitle,
  rows,
  exportAction,
  emptyMessage = "Belum ada data untuk ditampilkan.",
  className,
}: ReportTableCardProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        "overflow-hidden rounded-[1.5rem] border border-border/70 bg-card text-card-foreground shadow-[var(--shadow-card)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>
        {exportAction ? <div className="shrink-0">{exportAction}</div> : null}
      </div>

      {rows.length === 0 ? (
        <div className="px-4 py-10 text-center text-xs text-muted-foreground sm:px-5">
          {emptyMessage}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/60 text-muted-foreground">
                <th scope="col" className="px-4 py-2.5 font-medium sm:px-5">
                  Tanggal
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Keterangan
                </th>
                <th
                  scope="col"
                  className="hidden px-4 py-2.5 font-medium md:table-cell"
                >
                  Kategori & Rekening
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 text-right font-medium sm:px-5"
                >
                  Nominal
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => {
                const normalized = (row.type ?? "").toLowerCase();
                const isIncome = normalized === "income";
                const isExpense = normalized === "expense";
                const signedAmount = isExpense
                  ? -Math.abs(row.amount)
                  : Math.abs(row.amount);

                return (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-secondary/35"
                  >
                    <td className="px-4 py-3 text-xs whitespace-nowrap sm:px-5">
                      <DateText value={row.date} variant="medium" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-foreground">
                          {row.title}
                        </span>
                        {isIncome ? (
                          <StatusBadge variant="income">Pemasukan</StatusBadge>
                        ) : isExpense ? (
                          <StatusBadge variant="expense">
                            Pengeluaran
                          </StatusBadge>
                        ) : null}
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-muted-foreground md:table-cell">
                      {[row.category, row.account]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap sm:px-5">
                      <AmountText
                        value={signedAmount}
                        currency={row.currency ?? "IDR"}
                        tone={
                          isIncome
                            ? "income"
                            : isExpense
                              ? "expense"
                              : "neutral"
                        }
                        withSign={isIncome || isExpense}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
