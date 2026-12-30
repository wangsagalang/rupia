"use client";
import { formatDate } from "@/lib/format";

import { getTodayKey } from "@/lib/date-utils";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import { showActionProblem } from "@/lib/call-action";
import { shiftMonthKey } from "@/lib/month-key";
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
  /** Bulan (YYYY-MM) yang dimuat di `transactions`. */
  monthKey: string;
  transactions: CalendarTx[];
  accountNames: Record<string, string>;
  defaultCurrency: string;
  today: string;
}

export function CalendarClient({
  monthKey,
  transactions,
  accountNames,
  defaultCurrency,
  today,
}: CalendarClientProps) {
  const todayIso = today || getTodayKey();
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Bulan yang dituju langsung tampil; datanya menyusul lewat `monthKey`.
  const [viewedMonth, setViewedMonth] = useOptimistic(monthKey);
  const isLoading = viewedMonth !== monthKey;
  const [year, month] = [
    Number(viewedMonth.slice(0, 4)),
    Number(viewedMonth.slice(5)) - 1,
  ];

  const [pickedDate, setPickedDate] = useState(todayIso);
  const selectedDate = pickedDate.startsWith(viewedMonth)
    ? pickedDate
    : todayIso.startsWith(viewedMonth)
      ? todayIso
      : `${viewedMonth}-01`;

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const showMonth = (nextMonth: string) => {
    // Tanpa internet, pindah alamat akan membuka halaman error browser.
    if (nextMonth !== monthKey && !navigator.onLine) {
      showActionProblem(
        "Internet terputus",
        "Bulan lain belum bisa dibuka. Sambungkan internet, lalu coba lagi.",
      );
      return;
    }
    startTransition(() => {
      setViewedMonth(nextMonth);
      router.replace(`/calendar?bulan=${nextMonth}`, { scroll: false });
    });
  };

  const txByDate = new Map<string, CalendarTx[]>();
  for (const tx of transactions) {
    const list = txByDate.get(tx.occurred_on) ?? [];
    list.push(tx);
    txByDate.set(tx.occurred_on, list);
  }

  const cells: Array<{ day: number | null; iso: string | null }> = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({ day: null, iso: null });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cells.push({ day, iso });
  }

  const selectedList = txByDate.get(selectedDate) ?? [];

  const selectedIncome = selectedList
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const selectedExpense = selectedList
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const monthIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const monthExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <Card className="xl:col-span-8">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="font-heading">
              {MONTH_NAMES[month]} {year}
            </CardTitle>
            <CardDescription>
              Klik tanggal untuk lihat transaksinya.
            </CardDescription>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => showMonth(shiftMonthKey(viewedMonth, -1))}
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setPickedDate(todayIso);
                showMonth(todayIso.slice(0, 7));
              }}
            >
              Hari ini
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => showMonth(shiftMonthKey(viewedMonth, 1))}
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[332px] sm:min-w-0">
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-1.5">
                    {w}
                  </div>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-7 gap-1 sm:gap-1.5">
                {cells.map((cell, idx) => {
                  if (!cell.day || !cell.iso) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="h-14 rounded-xl xl:h-20"
                      />
                    );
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
                      aria-pressed={isSelected}
                      aria-label={`${formatDate(cell.iso!, "UTC")}${isToday ? ", hari ini" : ""}${isSelected ? ", terpilih" : ""}${isLoading ? ", sedang dimuat" : items.length > 0 ? `, ${items.length} transaksi` : ", tidak ada transaksi"}`}
                      onClick={() => setPickedDate(cell.iso!)}
                      className={`flex h-14 flex-col items-center justify-between rounded-xl border p-1.5 text-xs transition-colors xl:h-20 ${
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
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-6 xl:col-span-4">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading">
              Aktivitas {formatDate(selectedDate, "UTC")}
            </CardTitle>
            <CardDescription>
              {isLoading
                ? "Memuat transaksi…"
                : `${selectedList.length} transaksi tercatat pada tanggal ini.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-24 w-full rounded-xl" />
            ) : selectedList.length === 0 ? (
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
                          <StatusBadge
                            variant={
                              tx.type === "income"
                                ? "income"
                                : tx.type === "expense"
                                  ? "expense"
                                  : "neutral"
                            }
                          >
                            {TYPE_LABELS[tx.type]}
                          </StatusBadge>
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

        <Card>
          <CardHeader>
            <CardTitle className="font-heading">Ringkasan</CardTitle>
            <CardDescription>
              Hari terpilih dan total {MONTH_NAMES[month]} {year}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {isLoading ? (
              <Skeleton className="h-28 w-full rounded-xl" />
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Pemasukan hari ini
                  </span>
                  <CurrencyDisplay
                    amount={selectedIncome}
                    currency={defaultCurrency}
                    size="sm"
                    tone="income"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Pengeluaran hari ini
                  </span>
                  <CurrencyDisplay
                    amount={selectedExpense}
                    currency={defaultCurrency}
                    size="sm"
                    tone="expense"
                  />
                </div>
                <div className="flex items-center justify-between border-t pt-3">
                  <span className="text-muted-foreground">
                    Pemasukan bulan ini
                  </span>
                  <CurrencyDisplay
                    amount={monthIncome}
                    currency={defaultCurrency}
                    size="sm"
                    tone="income"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Pengeluaran bulan ini
                  </span>
                  <CurrencyDisplay
                    amount={monthExpense}
                    currency={defaultCurrency}
                    size="sm"
                    tone="expense"
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
