"use client";

import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import type { Tables } from "@/types/db";

type CalendarTx = Pick<
  Tables<"transactions">,
  "id" | "type" | "amount" | "occurred_on" | "note" | "account_id"
>;

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const TYPE_LABELS: Record<CalendarTx["type"], string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer: "Transfer",
};

interface CalendarClientProps {
  transactions: CalendarTx[];
  accountNames: Record<string, string>;
  defaultCurrency: string;
  today: string;
}

export function CalendarClient({
  transactions,
  accountNames,
  defaultCurrency,
  today,
}: CalendarClientProps) {
  const todayIso = today || new Date().toISOString().slice(0, 10);
  const [initYear, initMonth] = todayIso.split("-").map(Number);

  const [year, setYear] = useState(initYear || new Date().getFullYear());
  const [month, setMonth] = useState(
    Number.isFinite(initMonth) && initMonth >= 1
      ? initMonth - 1
      : new Date().getMonth(),
  );
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const txByDate = new Map<string, CalendarTx[]>();
  for (const tx of transactions) {
    const list = txByDate.get(tx.occurred_on) ?? [];
    list.push(tx);
    txByDate.set(tx.occurred_on, list);
  }

  const goPrevMonth = () => {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const cells: Array<{ day: number | null; iso: string | null }> = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({ day: null, iso: null });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cells.push({ day, iso });
  }

  const selectedList = txByDate.get(selectedDate) ?? [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="font-heading">
              {MONTH_NAMES[month]} {year}
            </CardTitle>
            <CardDescription>
              Klik tanggal untuk meninjau aktivitas transaksi harian.
            </CardDescription>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={goPrevMonth}
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setYear(initYear || new Date().getFullYear());
                setMonth(Number.isFinite(initMonth) && initMonth >= 1 ? initMonth - 1 : new Date().getMonth());
                setSelectedDate(todayIso);
              }}
            >
              Hari ini
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={goNextMonth}
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1.5">
                {w}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {cells.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return <div key={`empty-${idx}`} className="h-14 rounded-lg" />;
              }

              const items = txByDate.get(cell.iso) ?? [];
              const hasIncome = items.some((t) => t.type === "income");
              const hasExpense = items.some((t) => t.type === "expense");
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso!)}
                  className={`flex h-14 flex-col items-center justify-between rounded-lg border p-1.5 text-xs transition-colors ${
                    isSelected
                      ? "border-primary bg-primary/10 font-semibold"
                      : isToday
                        ? "border-primary/50 bg-muted/40"
                        : "border-border hover:bg-muted/50"
                  }`}
                >
                  <span>{cell.day}</span>
                  <div className="flex items-center gap-1">
                    {hasIncome ? (
                      <span
                        className="size-1.5 rounded-full bg-income"
                        title="Ada pemasukan"
                      />
                    ) : null}
                    {hasExpense ? (
                      <span
                        className="size-1.5 rounded-full bg-expense"
                        title="Ada pengeluaran"
                      />
                    ) : null}
                    {!hasIncome && !hasExpense && items.length > 0 ? (
                      <span
                        className="size-1.5 rounded-full bg-muted-foreground"
                        title="Ada transfer"
                      />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle className="font-heading">
            Aktivitas {selectedDate}
          </CardTitle>
          <CardDescription>
            {selectedList.length} transaksi tercatat pada tanggal ini.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {selectedList.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Tidak ada transaksi"
              description="Tidak ada catatan pemasukan, pengeluaran, maupun transfer pada tanggal ini."
            />
          ) : (
            <ul className="divide-y">
              {selectedList.map((tx) => {
                const signedAmount =
                  tx.type === "income"
                    ? Number(tx.amount)
                    : tx.type === "expense"
                      ? -Number(tx.amount)
                      : Number(tx.amount);
                return (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium">
                          {tx.note || TYPE_LABELS[tx.type]}
                        </span>
                        <Badge variant="secondary">
                          {TYPE_LABELS[tx.type]}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {accountNames[tx.account_id] ?? "Rekening"}
                      </p>
                    </div>
                    <CurrencyDisplay
                      amount={signedAmount}
                      currency={defaultCurrency}
                      size="sm"
                      tone={tx.type === "transfer" ? "neutral" : "auto"}
                      signed={tx.type !== "transfer"}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
