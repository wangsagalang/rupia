"use client";

import { useState } from "react";
import { BarChart3 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";

export interface AnalyticsPeriodRow {
  key: string;
  label: string;
  income: number;
  expense: number;
}

interface AnalyticsPeriodTableProps {
  monthlyRows: AnalyticsPeriodRow[];
  dailyRows: AnalyticsPeriodRow[];
  defaultCurrency: string;
}

export function AnalyticsPeriodTable({
  monthlyRows,
  dailyRows,
  defaultCurrency,
}: AnalyticsPeriodTableProps) {
  const [granularity, setGranularity] = useState<"monthly" | "daily">(
    "monthly",
  );

  const sourceRows = granularity === "daily" ? dailyRows : monthlyRows;

  const enrichedRows = sourceRows.map((row) => {
    const net = row.income - row.expense;
    const rate =
      row.income > 0 ? Math.max(0, Math.round((net / row.income) * 100)) : 0;
    return {
      ...row,
      net,
      rate,
    };
  });

  const peakRow =
    enrichedRows.length > 0
      ? [...enrichedRows].sort((a, b) => b.expense - a.expense)[0]
      : null;

  const avgExpense =
    enrichedRows.length > 0
      ? Math.round(
          enrichedRows.reduce((sum, r) => sum + r.expense, 0) /
            enrichedRows.length,
        )
      : 0;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="font-heading">
            Tabel Analitik {granularity === "daily" ? "Harian" : "Periode"}
          </CardTitle>
          <CardDescription>
            {granularity === "daily"
              ? "Rincian pemasukan, pengeluaran, arus kas bersih, dan rasio tabungan harian (14 hari terakhir)."
              : "Rincian pemasukan, pengeluaran, arus kas bersih, dan rasio tabungan per bulan."}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
          <div className="inline-flex rounded-full border border-border/60 bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setGranularity("monthly")}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                granularity === "monthly"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => setGranularity("daily")}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                granularity === "daily"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Harian
            </button>
          </div>
          <div>
            <span className="text-muted-foreground">Rata-rata keluar: </span>
            <span className="font-medium">
              <CurrencyDisplay
                amount={avgExpense}
                currency={defaultCurrency}
                size="sm"
              />
            </span>
          </div>
          {peakRow ? (
            <div className="rounded-full border border-border/60 bg-muted/40 px-3 py-1.5">
              <span className="text-muted-foreground">
                Puncak ({peakRow.label}):{" "}
              </span>
              <span className="font-semibold text-foreground">
                <CurrencyDisplay
                  amount={peakRow.expense}
                  currency={defaultCurrency}
                  size="sm"
                  tone="expense"
                />
              </span>
            </div>
          ) : null}
        </div>
      </CardHeader>
      <CardContent>
        {enrichedRows.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="Belum ada data tabel analitik"
            description="Catat transaksi untuk melihat tabel analitik bulanan maupun harian."
          />
        ) : (
          <div className="overflow-x-auto rounded-[1.25rem] border border-border/70">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                  <th className="px-4 py-3">
                    {granularity === "daily" ? "Tanggal" : "Periode"}
                  </th>
                  <th className="px-4 py-3 text-right">Pemasukan</th>
                  <th className="px-4 py-3 text-right">Pengeluaran</th>
                  <th className="px-4 py-3 text-right">Net</th>
                  <th className="px-4 py-3 text-right">Savings rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {enrichedRows.map((row) => {
                  const isPeak = peakRow?.key === row.key;
                  return (
                    <tr
                      key={row.key}
                      className={
                        isPeak
                          ? "bg-muted/30 transition-colors hover:bg-muted/50"
                          : "transition-colors hover:bg-muted/30"
                      }
                    >
                      <td className="px-4 py-3 font-medium text-foreground">
                        <div className="flex items-center gap-2">
                          <span>{row.label}</span>
                          {isPeak ? (
                            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                              Tertinggi
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-income">
                        +
                        <CurrencyDisplay
                          amount={row.income}
                          currency={defaultCurrency}
                          size="sm"
                        />
                      </td>
                      <td className="px-4 py-3 text-right text-expense">
                        -
                        <CurrencyDisplay
                          amount={row.expense}
                          currency={defaultCurrency}
                          size="sm"
                        />
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        <CurrencyDisplay
                          amount={row.net}
                          currency={defaultCurrency}
                          size="sm"
                          tone="auto"
                          signed
                        />
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-foreground">
                        {row.rate}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
