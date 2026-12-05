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
            Saldo aktif berjalan dan arus kas periode{" "}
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
          sublabel="Saldo berjalan seluruh rekening aktif"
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
          sublabel="Mutasi masuk bulan berjalan"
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
          sublabel="Mutasi keluar bulan berjalan"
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
          sublabel="Selisih pemasukan & pengeluaran"
          accent="sage"
        />
      </div>

      {typeof budgetLimit === "number" &&
      budgetLimit > 0 &&
      typeof budgetSpent === "number" ? (
        <div className="rounded-xl border border-border bg-card p-4">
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
