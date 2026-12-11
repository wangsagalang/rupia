import { AmountText } from "@/components/shared/amount-text";
import { DateText } from "@/components/shared/date-text";
import { StatBlock } from "@/components/shared/stat-block";
import { StatusProgress } from "@/components/shared/status-progress";
import { cn } from "@/lib/utils";

interface OverviewSummaryStripProps {
  displayName?: string | null;
  totalActiveBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyNet: number;
  budgetSpent?: number;
  budgetLimit?: number;
  currency?: string;
  referenceDate?: Date;
  className?: string;
}

export function OverviewSummaryStrip({
  displayName,
  totalActiveBalance,
  monthlyIncome,
  monthlyExpense,
  monthlyNet,
  budgetSpent,
  budgetLimit,
  currency = "IDR",
  referenceDate,
  className,
}: OverviewSummaryStripProps) {
  const greeting = displayName?.trim()
    ? `Halo, ${displayName.trim()}`
    : "Ringkasan Keuangan";

  return (
    <section
      aria-label="Ringkasan utama"
      className={cn("space-y-4", className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
            {greeting}
          </h2>
          <p className="text-xs text-muted-foreground">
            Saldo dan arus kas per{" "}
            <DateText
              value={referenceDate ?? new Date()}
              variant="short"
              className="font-medium text-foreground"
            />
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatBlock
          label="Total saldo aktif"
          value={<AmountText value={totalActiveBalance} currency={currency} />}
          sublabel="Gabungan semua rekening aktif"
          accent="forest"
        />

        <StatBlock
          label="Pemasukan bulan ini"
          value={
            <AmountText
              value={monthlyIncome}
              currency={currency}
              tone="income"
              withSign
            />
          }
          sublabel="Uang masuk bulan ini"
          accent="income"
        />

        <StatBlock
          label="Pengeluaran bulan ini"
          value={
            <AmountText
              value={monthlyExpense}
              currency={currency}
              tone="expense"
              withSign={monthlyExpense > 0}
            />
          }
          sublabel="Uang keluar bulan ini"
          accent="expense"
        />

        <StatBlock
          label="Arus kas bersih bulan ini"
          value={
            <AmountText
              value={monthlyNet}
              currency={currency}
              tone="auto"
              withSign
            />
          }
          sublabel="Masuk dikurangi keluar"
          accent="sage"
        />
      </div>

      {typeof budgetLimit === "number" &&
      budgetLimit > 0 &&
      typeof budgetSpent === "number" ? (
        <div className="rounded-[1.5rem] border border-border/70 bg-card p-5 shadow-[var(--shadow-card)]">
          <StatusProgress
            current={budgetSpent}
            target={budgetLimit}
            label="Pemakaian anggaran aktif bulan ini"
          />
        </div>
      ) : null}
    </section>
  );
}
