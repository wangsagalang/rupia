import type { Metadata } from "next";
import { connection } from "next/server";
import { BarChart3 } from "lucide-react";
import { Suspense } from "react";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { DailyCashflowTable } from "@/features/analytics/components/daily-cashflow-table";
import { buildDailyCashflow, shiftDateKey } from "@/lib/analytics/daily";
import { todayDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/db";

export const metadata: Metadata = { title: "Analitik" };

const PAGE_SIZE = 1000;
const MAX_PAGES = 50;
const DAILY_TABLE_DAYS = 14;
const AVERAGE_WINDOW_DAYS = 30;

type ServerClient = Awaited<ReturnType<typeof createClient>>;
type TxRow = Pick<
  Tables<"transactions">,
  "id" | "type" | "amount" | "category_id" | "occurred_on"
>;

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

/** Memuat semua transaksi; PostgREST membatasi 1000 baris per permintaan. */
async function fetchAllTransactions(
  supabase: ServerClient,
  userId: string,
): Promise<TxRow[] | null> {
  const rows: TxRow[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = page * PAGE_SIZE;
    const { data, error } = await supabase
      .from("transactions")
      .select("id, type, amount, category_id, occurred_on")
      .eq("user_id", userId)
      .order("occurred_on", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error("[analytics] gagal memuat transaksi:", error.code);
      return null;
    }
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

async function AnalyticsContent() {
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [txList, { data: categories }, { data: profile }] = await Promise.all([
    fetchAllTransactions(supabase, userId),
    supabase.from("categories").select("id, name, kind"),
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  if (txList === null) {
    return (
      <ErrorState
        title="Analitik tidak dapat dimuat"
        description="Data transaksi gagal diambil. Muat ulang halaman untuk mencoba lagi."
      />
    );
  }

  const defaultCurrency = profile?.currency ?? "IDR";
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c.name]));

  // Dipanggil setelah akses data dinamis (cookies) agar aman dengan cacheComponents.
  const todayKey = todayDateKey(profile?.timezone ?? "Asia/Jakarta");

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

  const windowStart = shiftDateKey(todayKey, -(AVERAGE_WINDOW_DAYS - 1));
  const recentExpense = txList
    .filter(
      (tx) =>
        tx.type === "expense" &&
        tx.occurred_on >= windowStart &&
        tx.occurred_on <= todayKey,
    )
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const dailyAvgExpense = Math.round(recentExpense / AVERAGE_WINDOW_DAYS);
  const dailyRows = buildDailyCashflow(txList, todayKey, DAILY_TABLE_DAYS);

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

  return (
    <div className="space-y-6">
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
              Rata-rata belanja harian ({AVERAGE_WINDOW_DAYS} hari)
            </CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={dailyAvgExpense}
                currency={defaultCurrency}
                size="lg"
                tone="expense"
              />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pos pengeluaran terbesar</CardDescription>
            <CardTitle className="font-heading text-xl">
              {topCategory ? topCategory.name : "Belum ada data"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {txList.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={BarChart3}
              title="Belum ada data untuk dianalisis"
              description="Catat pemasukan dan pengeluaran di menu Transaksi, nanti grafiknya muncul di sini."
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <DailyCashflowTable
            rows={dailyRows}
            currency={defaultCurrency}
            todayKey={todayKey}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="font-heading">
                  Distribusi pengeluaran per kategori
                </CardTitle>
                <CardDescription>
                  Ke mana uangmu paling banyak pergi.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {categoryBreakdown.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Belum ada catatan pengeluaran.
                  </p>
                ) : (
                  <ul className="space-y-4">
                    {categoryBreakdown.map((item) => (
                      <li key={item.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium">{item.name}</span>
                          <span className="text-muted-foreground">
                            <CurrencyDisplay
                              amount={item.amount}
                              currency={defaultCurrency}
                              size="sm"
                              tone="neutral"
                            />{" "}
                            ({item.pct}%)
                          </span>
                        </div>
                        <Progress value={item.pct} />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-heading">
                  Arus kas bulanan (6 bulan terakhir)
                </CardTitle>
                <CardDescription>
                  Uang masuk dan keluar tiap bulan.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {monthlySeries.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Belum ada transaksi pemasukan atau pengeluaran.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {monthlySeries.map(([ym, stats]) => {
                      const net = stats.income - stats.expense;
                      return (
                        <li
                          key={ym}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <div>
                            <p className="font-medium">
                              {formatMonthLabel(ym)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Masuk{" "}
                              <CurrencyDisplay
                                amount={stats.income}
                                currency={defaultCurrency}
                                size="sm"
                                tone="income"
                              />{" "}
                              · Keluar{" "}
                              <CurrencyDisplay
                                amount={stats.expense}
                                currency={defaultCurrency}
                                size="sm"
                                tone="expense"
                              />
                            </p>
                          </div>
                          <CurrencyDisplay
                            amount={net}
                            currency={defaultCurrency}
                            tone="auto"
                            signed
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analitik"
        title="Analitik"
        description="Lihat ke mana uangmu pergi dan bagaimana arus kas berubah tiap bulan."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-md" />}>
        <AnalyticsContent />
      </Suspense>
    </div>
  );
}
