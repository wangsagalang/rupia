import { ErrorState } from "@/components/shared/error-state";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BarChart3, PieChart } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { AnalyticsSummaryGrid } from "@/components/shared/analytics-summary-grid";
import { Progress } from "@/components/ui/progress";
import {
  AnalyticsPeriodTable,
  type AnalyticsPeriodRow,
} from "@/features/analytics/components/analytics-period-table";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Analitik" };

function formatMonthLabel(ym: string) {
  const [year, month] = ym.split("-");
  const months = [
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
  const mIdx = Number(month) - 1;
  return `${months[mIdx] ?? month} ${year}`;
}

async function AnalyticsContent() {
  const userId = await requireUser();
  const supabase = await createClient();

  const [txRes, catRes] = await Promise.all([
    supabase
      .from("transactions")
      .select("id, type, amount, occurred_on, category_id")
      .eq("user_id", userId)
      .order("occurred_on", { ascending: false }),
    supabase.from("categories").select("id, name").eq("user_id", userId),
  ]);

  if (txRes.error || catRes.error) {
    return (
      <ErrorState
        title="Gagal memuat data analitik"
        description="Data transaksi atau kategori gagal diambil. Silakan muat ulang halaman."
      />
    );
  }

  const defaultCurrency = "IDR";
  const transactions = txRes.data ?? [];
  const categoryNameMap = new Map(
    (catRes.data ?? []).map((c) => [c.id, c.name]),
  );

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const savingsRatePercent =
    totalIncome > 0
      ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100)
      : 0;

  const uniqueDays = new Set(
    transactions
      .filter((t) => t.type === "expense" && t.occurred_on)
      .map((t) => t.occurred_on.slice(0, 10)),
  );
  const dailyAverageExpense =
    uniqueDays.size > 0 ? Math.round(totalExpense / uniqueDays.size) : 0;

  const expenseByCategoryMap = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== "expense") continue;
    const catName =
      (tx.category_id && categoryNameMap.get(tx.category_id)) || "Lainnya";
    expenseByCategoryMap.set(
      catName,
      (expenseByCategoryMap.get(catName) ?? 0) + Number(tx.amount || 0),
    );
  }

  const categoryBreakdown = [...expenseByCategoryMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, amount]) => ({
      name,
      amount,
      pct: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
    }));

  const topCategory = categoryBreakdown[0] ?? null;
  const smallestCategory =
    categoryBreakdown.length > 1
      ? categoryBreakdown[categoryBreakdown.length - 1]
      : null;

  const monthlyMap = new Map<string, { income: number; expense: number }>();
  for (const tx of transactions) {
    const ym = tx.occurred_on?.slice(0, 7);
    if (!ym) continue;
    const current = monthlyMap.get(ym) ?? { income: 0, expense: 0 };
    const amt = Number(tx.amount || 0);
    if (tx.type === "income") current.income += amt;
    if (tx.type === "expense") current.expense += amt;
    monthlyMap.set(ym, current);
  }

  const monthlySeries = [...monthlyMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 6);

  const expenseDelta =
    monthlySeries.length >= 2 && monthlySeries[1][1].expense > 0
      ? Math.round(
          ((monthlySeries[0][1].expense - monthlySeries[1][1].expense) /
            monthlySeries[1][1].expense) *
            100,
        )
      : null;

  const monthlyRows: AnalyticsPeriodRow[] = monthlySeries.map(
    ([ym, values]) => ({
      key: ym,
      label: formatMonthLabel(ym),
      income: values.income,
      expense: values.expense,
    }),
  );

  const dailyMap = new Map<string, { income: number; expense: number }>();
  for (const tx of transactions) {
    const dayKey = tx.occurred_on?.slice(0, 10);
    if (!dayKey) continue;
    const current = dailyMap.get(dayKey) ?? { income: 0, expense: 0 };
    const amt = Number(tx.amount || 0);
    if (tx.type === "income") current.income += amt;
    if (tx.type === "expense") current.expense += amt;
    dailyMap.set(dayKey, current);
  }

  const dailyRows: AnalyticsPeriodRow[] = [...dailyMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 14)
    .map(([dayKey, values]) => ({
      key: dayKey,
      label: dayKey,
      income: values.income,
      expense: values.expense,
    }));

  const periodLabel =
    monthlySeries.length > 0
      ? formatMonthLabel(monthlySeries[0][0])
      : "Semua Periode";

  return (
    <div className="space-y-6">
      <AnalyticsSummaryGrid
        periodLabel={periodLabel}
        savingsRatePercent={savingsRatePercent}
        dailyAverageExpense={dailyAverageExpense}
        totalExpense={totalExpense}
        currency={defaultCurrency}
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-9">
          <Card>
            <CardHeader>
              <CardTitle>Pengeluaran per kategori</CardTitle>
              <CardDescription>
                Distribusi pengeluaran berdasarkan kategori transaksi.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {categoryBreakdown.length === 0 ? (
                <EmptyState
                  icon={PieChart}
                  title="Belum ada data pengeluaran"
                  description="Catat transaksi pengeluaran untuk melihat rincian per kategori."
                />
              ) : (
                <div className="space-y-4">
                  {categoryBreakdown.map((item) => (
                    <div key={item.name} className="space-y-1.5">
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
        </div>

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

      <AnalyticsPeriodTable
        monthlyRows={monthlyRows}
        dailyRows={dailyRows}
        defaultCurrency={defaultCurrency}
      />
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
      <Suspense
        fallback={
          <Card>
            <CardContent className="py-8 text-sm text-muted-foreground">
              Memuat data analitik...
            </CardContent>
          </Card>
        }
      >
        <AnalyticsContent />
      </Suspense>
    </div>
  );
}
