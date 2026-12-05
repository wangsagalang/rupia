import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";
import { Suspense } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatBlock } from "@/components/shared/stat-block";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { summarizeMonthlyCashflow } from "@/lib/finance-queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Analitik" };

function formatMonthLabel(ym: string) {
  const [year, month] = ym.split("-");
  const names = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  const idx = Number(month) - 1;
  return `${names[idx] ?? month} ${year}`;
}

function getCutoffThirtyDaysBefore(latestIsoDate: string | undefined) {
  if (!latestIsoDate) return "1970-01-01";
  const parsedMs = Date.parse(`${latestIsoDate}T00:00:00Z`);
  if (Number.isNaN(parsedMs)) return "1970-01-01";
  return new Date(parsedMs - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

async function AnalyticsContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [{ data: transactions }, { data: categories }, { data: profile }] =
    await Promise.all([
      supabase
        .from("transactions")
        .select("id, type, amount, category_id, occurred_on")
        .eq("user_id", userId)
        .order("occurred_on", { ascending: true }),
      supabase.from("categories").select("id, name, kind"),
      supabase
        .from("profiles")
        .select("currency")
        .eq("id", userId)
        .maybeSingle(),
    ]);

  const txList = transactions ?? [];
  const defaultCurrency = profile?.currency ?? "IDR";
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c.name]));

  const monthlyCashflow = summarizeMonthlyCashflow(txList);

  const totalIncome = txList
    .filter((tx) => tx.type === "income")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const totalExpense = txList
    .filter((tx) => tx.type === "expense")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const savingsRate =
    totalIncome > 0
      ? Math.max(
          0,
          Math.round(((totalIncome - totalExpense) / totalIncome) * 100),
        )
      : 0;

  const latestDate = txList[txList.length - 1]?.occurred_on;
  const thirtyDaysCutoff = getCutoffThirtyDaysBefore(latestDate);

  const recent30Expense = txList
    .filter((tx) => tx.type === "expense" && tx.occurred_on >= thirtyDaysCutoff)
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const dailyAvgExpense = Math.round(recent30Expense / 30);

  const expenseByCategory = new Map<string, number>();
  for (const tx of txList) {
    if (tx.type !== "expense") continue;
    const key = tx.category_id ?? "uncategorized";
    expenseByCategory.set(
      key,
      (expenseByCategory.get(key) ?? 0) + Number(tx.amount || 0),
    );
  }

  const categoryBreakdown = Array.from(expenseByCategory.entries())
    .map(([id, amount]) => ({
      id,
      name:
        id === "uncategorized"
          ? "Tanpa kategori"
          : (categoryMap.get(id) ?? "Kategori lainnya"),
      amount,
      pct:
        totalExpense > 0
          ? Math.min(100, Math.round((amount / totalExpense) * 100))
          : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const topCategory = categoryBreakdown[0] ?? null;

  const monthlyMap = new Map<string, { income: number; expense: number }>();
  for (const tx of txList) {
    if (tx.type === "transfer") continue;
    const ym = tx.occurred_on.slice(0, 7);
    const entry = monthlyMap.get(ym) ?? { income: 0, expense: 0 };
    if (tx.type === "income") {
      entry.income += Number(tx.amount || 0);
    } else if (tx.type === "expense") {
      entry.expense += Number(tx.amount || 0);
    }
    monthlyMap.set(ym, entry);
  }

  const monthlySeries = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6);

  const lastMonth = monthlySeries[monthlySeries.length - 1];
  const prevMonth = monthlySeries[monthlySeries.length - 2];
  const expenseDelta: number | null =
    lastMonth && prevMonth && prevMonth[1].expense > 0
      ? Math.round(
          ((lastMonth[1].expense - prevMonth[1].expense) /
            prevMonth[1].expense) *
            100,
        )
      : null;
  const smallestCategory =
    categoryBreakdown.length > 1
      ? categoryBreakdown[categoryBreakdown.length - 1]
      : null;

  const analyticsTableRows = monthlySeries.map(([ym, values]) => {
    const net = values.income - values.expense;
    const rate =
      values.income > 0
        ? Math.max(0, Math.round((net / values.income) * 100))
        : 0;
    return {
      ym,
      label: formatMonthLabel(ym),
      income: values.income,
      expense: values.expense,
      net,
      rate,
    };
  });

  const peakExpenseRow =
    analyticsTableRows.length > 0
      ? [...analyticsTableRows].sort((a, b) => b.expense - a.expense)[0]
      : null;

  const avgMonthlyExpense =
    analyticsTableRows.length > 0
      ? Math.round(
          analyticsTableRows.reduce((sum, r) => sum + r.expense, 0) /
            analyticsTableRows.length,
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatBlock
          label="Pemasukan bulan ini"
          value={
            <AmountText
              value={monthlyCashflow.monthlyIncome}
              currency={defaultCurrency}
              tone="income"
              withSign
            />
          }
          sublabel={`Periode ${monthlyCashflow.monthKey}`}
          accent="income"
        />

        <StatBlock
          label="Pengeluaran bulan ini"
          value={
            <AmountText
              value={monthlyCashflow.monthlyExpense}
              currency={defaultCurrency}
              tone="expense"
              withSign={monthlyCashflow.monthlyExpense > 0}
            />
          }
          sublabel={`Periode ${monthlyCashflow.monthKey}`}
          accent="expense"
        />

        <StatBlock
          label="Arus kas bersih bulan ini"
          value={
            <AmountText
              value={monthlyCashflow.monthlyNet}
              currency={defaultCurrency}
              tone="auto"
              withSign
            />
          }
          sublabel={`Periode ${monthlyCashflow.monthKey}`}
          accent="sage"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Rasio tabungan (savings rate)</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {savingsRate}%
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>
              Rata-rata pengeluaran harian (30 hari)
            </CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={dailyAvgExpense}
                currency={defaultCurrency}
              />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Kategori pengeluaran terbesar</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {topCategory ? topCategory.name : "Belum ada data"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-heading">
              Tabel Analitik Periode
            </CardTitle>
            <CardDescription>
              Rincian pemasukan, pengeluaran, arus kas bersih, dan rasio
              tabungan per bulan.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
            <div>
              <span className="text-muted-foreground">Rata-rata keluar: </span>
              <span className="font-medium">
                <CurrencyDisplay
                  amount={avgMonthlyExpense}
                  currency={defaultCurrency}
                  size="sm"
                />
              </span>
            </div>
            {peakExpenseRow ? (
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                <span className="text-muted-foreground">
                  Puncak ({peakExpenseRow.label}):{" "}
                </span>
                <span className="font-semibold text-foreground">
                  <CurrencyDisplay
                    amount={peakExpenseRow.expense}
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
          {analyticsTableRows.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="Belum ada data tabel analitik"
              description="Catat transaksi lintas bulan untuk melihat tabel analitik bulanan."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-3">Periode</th>
                    <th className="px-4 py-3 text-right">Pemasukan</th>
                    <th className="px-4 py-3 text-right">Pengeluaran</th>
                    <th className="px-4 py-3 text-right">Net</th>
                    <th className="px-4 py-3 text-right">Savings rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {analyticsTableRows.map((row) => {
                    const isPeak = peakExpenseRow?.ym === row.ym;
                    return (
                      <tr
                        key={row.ym}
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

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle>Rincian pengeluaran per kategori</CardTitle>
            <CardDescription>
              Persentase porsi pengeluaran berdasarkan kategori.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categoryBreakdown.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="Belum ada data pengeluaran"
                description="Catat transaksi pengeluaran untuk melihat rincian per kategori."
              />
            ) : (
              <div className="space-y-4">
                {categoryBreakdown.map((item) => (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-foreground">
                        {item.name}
                      </span>
                      <span className="text-muted-foreground">
                        <CurrencyDisplay
                          amount={item.amount}
                          currency={defaultCurrency}
                        />{" "}
                        ({item.pct}%)
                      </span>
                    </div>
                    <Progress value={item.pct} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tren bulanan (6 periode terakhir)</CardTitle>
            <CardDescription>
              Perbandingan pemasukan dan pengeluaran per bulan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {monthlySeries.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="Belum ada tren bulanan"
                description="Riwayat transaksi lintas bulan akan muncul di sini."
              />
            ) : (
              <div className="space-y-3">
                {monthlySeries.map(([ym, values]) => (
                  <div
                    key={ym}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm"
                  >
                    <span className="font-medium text-foreground">
                      {formatMonthLabel(ym)}
                    </span>
                    <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
                      <span className="text-income">
                        +
                        <CurrencyDisplay
                          amount={values.income}
                          currency={defaultCurrency}
                        />
                      </span>
                      <span className="text-expense">
                        -
                        <CurrencyDisplay
                          amount={values.expense}
                          currency={defaultCurrency}
                        />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle className="font-heading">Key insights</CardTitle>
            <CardDescription>Ringkasan pola dari data Anda.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Kategori terbesar</p>
              <p className="font-medium">
                {topCategory
                  ? `${topCategory.name} (${topCategory.pct}%)`
                  : "Belum ada data"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Kategori terkecil</p>
              <p className="font-medium">
                {smallestCategory
                  ? `${smallestCategory.name} (${smallestCategory.pct}%)`
                  : "Belum cukup data"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                Pengeluaran vs bulan sebelumnya
              </p>
              <p className="font-medium">
                {expenseDelta === null
                  ? "Belum cukup data"
                  : expenseDelta > 0
                    ? `Naik ${expenseDelta}%`
                    : expenseDelta < 0
                      ? `Turun ${Math.abs(expenseDelta)}%`
                      : "Tidak berubah"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total pemasukan</p>
              <CurrencyDisplay
                amount={totalIncome}
                currency={defaultCurrency}
                size="sm"
                tone="income"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-heading">
              Tabel Analitik Periode
            </CardTitle>
            <CardDescription>
              Rincian pemasukan, pengeluaran, arus kas bersih, dan rasio
              tabungan per bulan.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
            <div>
              <span className="text-muted-foreground">Rata-rata keluar: </span>
              <span className="font-medium">
                <CurrencyDisplay
                  amount={avgMonthlyExpense}
                  currency={defaultCurrency}
                  size="sm"
                />
              </span>
            </div>
            {peakExpenseRow ? (
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                <span className="text-muted-foreground">
                  Puncak ({peakExpenseRow.label}):{" "}
                </span>
                <span className="font-semibold text-foreground">
                  <CurrencyDisplay
                    amount={peakExpenseRow.expense}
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
          {analyticsTableRows.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="Belum ada data tabel analitik"
              description="Catat transaksi lintas bulan untuk melihat tabel analitik bulanan."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-3">Periode</th>
                    <th className="px-4 py-3 text-right">Pemasukan</th>
                    <th className="px-4 py-3 text-right">Pengeluaran</th>
                    <th className="px-4 py-3 text-right">Net</th>
                    <th className="px-4 py-3 text-right">Savings rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {analyticsTableRows.map((row) => {
                    const isPeak = peakExpenseRow?.ym === row.ym;
                    return (
                      <tr
                        key={row.ym}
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
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Analitik"
        description="Analisis rasio tabungan, rata-rata pengeluaran harian, kategori, dan tren bulanan."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <AnalyticsContent />
      </Suspense>
    </div>
  );
}
