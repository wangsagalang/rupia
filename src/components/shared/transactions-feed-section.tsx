"use client";

import { useMemo, useState, type ReactNode } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { EmptyStateAction } from "@/components/shared/empty-state-action";
import { StatBlock } from "@/components/shared/stat-block";
import { TransactionRowCard } from "@/components/shared/transaction-row-card";
import { summarizeMonthlyCashflow } from "@/lib/finance-queries";
import { cn } from "@/lib/utils";

export interface TransactionFeedItem {
  id: string;
  title?: string | null;
  note?: string | null;
  type: "income" | "expense" | "transfer" | string;
  amount: number;
  occurred_on?: string | null;
  created_at?: string | null;
  account_id?: string | null;
  transfer_account_id?: string | null;
  category_id?: string | null;
  currency?: string | null;
}

interface TransactionsFeedSectionProps {
  transactions: TransactionFeedItem[];
  accountNamesById?: Record<string, string>;
  categoryNamesById?: Record<string, string>;
  defaultCurrency?: string;
  onAddTransaction?: () => void;
  renderRowActions?: (tx: TransactionFeedItem) => ReactNode;
  className?: string;
}

type TypeFilter = "all" | "income" | "expense" | "transfer";

const FILTER_OPTIONS: { key: TypeFilter; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "income", label: "Pemasukan" },
  { key: "expense", label: "Pengeluaran" },
  { key: "transfer", label: "Transfer" },
];

export function TransactionsFeedSection({
  transactions,
  accountNamesById = {},
  categoryNamesById = {},
  defaultCurrency = "IDR",
  onAddTransaction,
  renderRowActions,
  className,
}: TransactionsFeedSectionProps) {
  const [filter, setFilter] = useState<TypeFilter>("all");

  const monthlySummary = useMemo(
    () => summarizeMonthlyCashflow(transactions),
    [transactions],
  );

  const filteredTransactions = useMemo(() => {
    if (filter === "all") return transactions;
    return transactions.filter((tx) => tx.type.toLowerCase() === filter);
  }, [transactions, filter]);

  return (
    <div className={cn("space-y-6", className)}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatBlock
          label="Pemasukan bulan ini"
          value={
            <AmountText
              value={monthlySummary.monthlyIncome}
              currency={defaultCurrency}
              tone="income"
              withSign
            />
          }
          sublabel={`Periode ${monthlySummary.monthKey}`}
          accent="income"
        />

        <StatBlock
          label="Pengeluaran bulan ini"
          value={
            <AmountText
              value={monthlySummary.monthlyExpense}
              currency={defaultCurrency}
              tone="expense"
              withSign={monthlySummary.monthlyExpense > 0}
            />
          }
          sublabel={`Periode ${monthlySummary.monthKey}`}
          accent="expense"
        />

        <StatBlock
          label="Arus kas bersih bulan ini"
          value={
            <AmountText
              value={monthlySummary.monthlyNet}
              currency={defaultCurrency}
              tone="auto"
              withSign
            />
          }
          sublabel={`Periode ${monthlySummary.monthKey}`}
          accent="sage"
        />
      </div>

      <section aria-label="Riwayat transaksi" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Filter jenis transaksi"
            className="flex flex-wrap items-center gap-1.5"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(opt.key)}
                  className={cn(
                    "min-h-9 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="text-xs text-muted-foreground">
            {filteredTransactions.length} transaksi
          </span>
        </div>

        {filteredTransactions.length === 0 ? (
          <EmptyStateAction
            title="Belum ada transaksi sesuai filter"
            description="Catat transaksi baru atau pilih filter lain untuk melihat riwayat arus kas."
            actionLabel={onAddTransaction ? "Catat transaksi" : undefined}
            onAction={onAddTransaction}
          />
        ) : (
          <div className="space-y-2.5">
            {filteredTransactions.map((tx) => {
              const txType = tx.type.toLowerCase();
              const fallbackLabel =
                txType === "income"
                  ? "Pemasukan"
                  : txType === "expense"
                    ? "Pengeluaran"
                    : "Transfer";

              const labelTitle =
                tx.title?.trim() || tx.note?.trim() || fallbackLabel;

              const accountLabel =
                (tx.account_id && accountNamesById[tx.account_id]) || null;
              const transferTargetLabel =
                txType === "transfer" && tx.transfer_account_id
                  ? accountNamesById[tx.transfer_account_id]
                  : null;
              const subtitle = transferTargetLabel
                ? `Tujuan: ${transferTargetLabel}`
                : tx.title?.trim() && tx.note?.trim()
                  ? tx.note.trim()
                  : null;

              const categoryLabel =
                (tx.category_id && categoryNamesById[tx.category_id]) || null;

              return (
                <TransactionRowCard
                  key={tx.id}
                  title={labelTitle}
                  subtitle={subtitle}
                  categoryLabel={categoryLabel}
                  accountLabel={accountLabel}
                  type={tx.type}
                  amount={Number(tx.amount || 0)}
                  occurredOn={tx.occurred_on || tx.created_at || new Date()}
                  currency={tx.currency ?? defaultCurrency}
                  actions={renderRowActions ? renderRowActions(tx) : null}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
