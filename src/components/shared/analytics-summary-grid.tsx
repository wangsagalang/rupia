import { AmountText } from "@/components/shared/amount-text";
import { StatBlock } from "@/components/shared/stat-block";
import { StatusBadge } from "@/components/shared/status-badge";
import { StatusProgress } from "@/components/shared/status-progress";
import { cn } from "@/lib/utils";

interface CategoryBreakdownItem {
  id: string;
  label: string;
  amount: number;
}

interface AnalyticsSummaryGridProps {
  periodLabel: string;
  savingsRatePercent: number;
  dailyAverageExpense: number;
  totalExpense: number;
  topCategoryLabel?: string | null;
  topCategoryAmount?: number | null;
  categories?: CategoryBreakdownItem[];
  currency?: string;
  className?: string;
}

export function AnalyticsSummaryGrid({
  periodLabel,
  savingsRatePercent,
  dailyAverageExpense,
  totalExpense,
  topCategoryLabel,
  topCategoryAmount,
  categories = [],
  currency = "IDR",
  className,
}: AnalyticsSummaryGridProps) {
  const safeSavingsRate = Number.isFinite(savingsRatePercent)
    ? Math.round(savingsRatePercent)
    : 0;

  return (
    <section
      aria-label="Ringkasan analitik"
      className={cn("space-y-4", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          Analisis Arus Kas & Kategori
        </h2>
        <StatusBadge variant="neutral">Periode: {periodLabel}</StatusBadge>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatBlock
          label="Rasio tabungan"
          value={`${safeSavingsRate}%`}
          sublabel={`Berdasarkan periode ${periodLabel}`}
          accent="income"
        />

        <StatBlock
          label="Rata-rata pengeluaran harian"
          value={
            <AmountText
              value={dailyAverageExpense}
              currency={currency}
              tone="expense"
            />
          }
          sublabel={`Periode ${periodLabel}`}
          accent="expense"
        />

        <StatBlock
          label="Kategori pengeluaran terbesar"
          value={
            typeof topCategoryAmount === "number" ? (
              <AmountText
                value={topCategoryAmount}
                currency={currency}
                className="text-lg sm:text-xl"
              />
            ) : (
              <span className="text-base font-medium text-muted-foreground">
                Belum ada data
              </span>
            )
          }
          sublabel={topCategoryLabel ?? "Belum ada kategori dominan"}
          accent="sage"
        />
      </div>

      {categories.length > 0 ? (
        <div className="space-y-4 rounded-[1.5rem] border border-border/70 bg-card p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              Komposisi Pengeluaran per Kategori
            </h3>
            <span className="text-xs text-muted-foreground">{periodLabel}</span>
          </div>

          <div className="space-y-3">
            {categories.map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-foreground">
                    {item.label}
                  </span>
                  <AmountText
                    value={item.amount}
                    currency={currency}
                    className="text-xs"
                  />
                </div>
                <StatusProgress
                  current={item.amount}
                  target={totalExpense > 0 ? totalExpense : 1}
                  showBadge={false}
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
