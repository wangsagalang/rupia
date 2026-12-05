import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, PiggyBank, ReceiptText, Wallet } from "lucide-react";
import { Suspense } from "react";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/db";

export const metadata: Metadata = { title: "Ringkasan" };

type TransactionRow = Tables<"transactions">;

const MONTH_SHORT = [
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

const TX_TYPE_LABELS: Record<TransactionRow["type"], string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer: "Transfer",
};

async function OverviewContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [
    { data: profile },
    { data: balances },
    { data: transactions },
    { data: budgets },
    { data: categories },
    { data: goals },
    { data: contributions },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("account_balances")
      .select(
        "account_id, name, type, currency, initial_balance, current_balance, is_archived",
      )
      .eq("user_id", userId),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("budgets")
      .select("id, category_id, amount, starts_on, ends_on, is_active")
      .eq("user_id", userId)
      .eq("is_active", true),
    supabase.from("categories").select("id, name"),
    supabase
      .from("saving_goals")
      .select("id, name, target_amount, status")
      .eq("user_id", userId)
      .eq("status", "active"),
    supabase
      .from("goal_contributions")
      .select("goal_id, amount")
      .eq("user_id", userId),
  ]);

  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const todayKey =
    toDateKey(new Date(), timeZone) ?? new Date().toISOString().slice(0, 10);
  const currentMonthKey = todayKey.slice(0, 7);

  const balanceRows = balances ?? [];
  const activeAccounts = balanceRows.filter(
    (acc) => !acc.is_archived && typeof acc.account_id === "string",
  );
  const transactionList = transactions ?? [];
  const defaultCurrency = profile?.currency ?? "IDR";

  const balanceMap = new Map<string, number>();
  const accountNameMap = new Map<string, string>();
  const accountCurrencyMap = new Map<string, string>();

  for (const acc of balanceRows) {
    if (!acc.account_id) continue;
    balanceMap.set(acc.account_id, Number(acc.current_balance ?? 0));
    accountNameMap.set(acc.account_id, acc.name ?? "Rekening");
    accountCurrencyMap.set(acc.account_id, acc.currency ?? defaultCurrency);
  }

  const totalCurrentBalance = activeAccounts.reduce(
    (sum, acc) => sum + Number(acc.current_balance ?? 0),
    0,
  );

  const currentMonthTransactions = transactionList.filter((tx) =>
    tx.occurred_on.startsWith(currentMonthKey),
  );

  const monthIncome = currentMonthTransactions
    .filter((tx) => tx.type === "income")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const monthExpense = currentMonthTransactions
    .filter((tx) => tx.type === "expense")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const recentTransactions = transactionList.slice(0, 7);

  // Arus kas 6 bulan terakhir (tanpa transfer).
  const monthlyMap = new Map<string, { income: number; expense: number }>();
  for (const tx of transactionList) {
    if (tx.type === "transfer") continue;
    const ym = tx.occurred_on.slice(0, 7);
    const entry = monthlyMap.get(ym) ?? { income: 0, expense: 0 };
    if (tx.type === "income") entry.income += Number(tx.amount || 0);
    else entry.expense += Number(tx.amount || 0);
    monthlyMap.set(ym, entry);
  }
  const monthlySeries = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6);
  const chartMax = Math.max(
    1,
    ...monthlySeries.flatMap(([, v]) => [v.income, v.expense]),
  );

  // Anggaran aktif: realisasi dari transaksi pengeluaran.
  const expenseList = transactionList.filter((tx) => tx.type === "expense");
  const budgetRows = (budgets ?? []).slice(0, 4).map((b) => {
    const spent = expenseList
      .filter((tx) => {
        if (tx.occurred_on < b.starts_on) return false;
        if (b.ends_on && tx.occurred_on > b.ends_on) return false;
        if (b.category_id && tx.category_id !== b.category_id) return false;
        return true;
      })
      .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
    const limit = Number(b.amount || 0);
    return {
      id: b.id,
      name: b.category_id
        ? (categoryMap.get(b.category_id) ?? "Kategori")
        : "Semua Pengeluaran",
      spent,
      limit,
      pct: limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0,
      over: spent > limit,
    };
  });

  // Target tabungan aktif.
  const savedByGoal = new Map<string, number>();
  for (const c of contributions ?? []) {
    savedByGoal.set(
      c.goal_id,
      (savedByGoal.get(c.goal_id) ?? 0) + Number(c.amount || 0),
    );
  }
  const goalRows = (goals ?? []).slice(0, 4).map((g) => {
    const target = Number(g.target_amount || 0);
    const saved = savedByGoal.get(g.id) ?? 0;
    return {
      id: g.id,
      name: g.name,
      saved,
      target,
      pct: target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0,
    };
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total saldo aktif</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalCurrentBalance}
                currency={defaultCurrency}
                size="lg"
                tone="auto"
              />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>
              Pemasukan bulan ini ({currentMonthKey})
            </CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={monthIncome}
                currency={defaultCurrency}
                size="lg"
                tone="income"
              />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>
              Pengeluaran bulan ini ({currentMonthKey})
            </CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={monthExpense}
                currency={defaultCurrency}
                size="lg"
                tone="expense"
              />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>
              Arus kas bersih bulan ini ({currentMonthKey})
            </CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={monthIncome - monthExpense}
                currency={defaultCurrency}
                size="lg"
                tone="auto"
                signed
              />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">
                Arus kas 6 bulan terakhir
              </CardTitle>
              <CardDescription>
                Perbandingan pemasukan dan pengeluaran per bulan.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {monthlySeries.length === 0 ? (
                <EmptyState
                  icon={ReceiptText}
                  title="Belum ada data arus kas"
                  description="Catat pemasukan atau pengeluaran untuk melihat tren bulanan."
                />
              ) : (
                <div>
                  <div className="flex h-40 items-end gap-3">
                    {monthlySeries.map(([ym, v]) => (
                      <div
                        key={ym}
                        className="flex h-full flex-1 items-end justify-center gap-1"
                      >
                        <div
                          className="w-full max-w-8 rounded-t-sm bg-income"
                          style={{
                            height: `${Math.max(2, Math.round((v.income / chartMax) * 100))}%`,
                          }}
                          title={`Pemasukan ${ym}`}
                        />
                        <div
                          className="w-full max-w-8 rounded-t-sm bg-expense"
                          style={{
                            height: `${Math.max(2, Math.round((v.expense / chartMax) * 100))}%`,
                          }}
                          title={`Pengeluaran ${ym}`}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex gap-3">
                    {monthlySeries.map(([ym]) => (
                      <p
                        key={ym}
                        className="flex-1 text-center text-xs text-muted-foreground"
                      >
                        {MONTH_SHORT[Number(ym.slice(5, 7)) - 1] ?? ym}
                      </p>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-income" />
                      Pemasukan
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-expense" />
                      Pengeluaran
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="font-heading">
                  Transaksi terbaru
                </CardTitle>
                <CardDescription>
                  Aktivitas pemasukan, pengeluaran, dan transfer terakhir.
                </CardDescription>
              </div>
              <Link
                href="/transactions"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Semua
                <ArrowUpRight className="ml-1 size-4" />
              </Link>
            </CardHeader>
            <CardContent>
              {recentTransactions.length === 0 ? (
                <EmptyState
                  icon={ReceiptText}
                  title="Belum ada transaksi"
                  description="Catat transaksi baru di menu Transaksi untuk mulai memantau arus kas."
                />
              ) : (
                <ul className="divide-y">
                  {recentTransactions.map((tx) => {
                    const accName =
                      accountNameMap.get(tx.account_id) ?? "Rekening";
                    const accCurrency =
                      accountCurrencyMap.get(tx.account_id) ?? defaultCurrency;
                    const signedAmount =
                      tx.type === "expense"
                        ? -Number(tx.amount)
                        : Number(tx.amount);

                    return (
                      <li
                        key={tx.id}
                        className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">
                              {tx.note || TX_TYPE_LABELS[tx.type]}
                            </span>
                            <Badge variant="secondary">
                              {TX_TYPE_LABELS[tx.type]}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {tx.occurred_on} · {accName}
                          </p>
                        </div>
                        <CurrencyDisplay
                          amount={signedAmount}
                          currency={accCurrency}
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

        <div className="space-y-6 xl:col-span-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="font-heading">Saldo rekening</CardTitle>
                <CardDescription>Saldo berjalan per rekening.</CardDescription>
              </div>
              <Link
                href="/accounts"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Kelola
                <ArrowUpRight className="ml-1 size-4" />
              </Link>
            </CardHeader>
            <CardContent>
              {activeAccounts.length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="Belum ada rekening aktif"
                  description="Tambahkan rekening pertama Anda untuk melihat rincian saldo."
                />
              ) : (
                <ul className="divide-y">
                  {activeAccounts.map((acc) => {
                    if (!acc.account_id) return null;
                    const accCurrency = acc.currency ?? defaultCurrency;
                    return (
                      <li
                        key={acc.account_id}
                        className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                      >
                        <div>
                          <p className="font-medium">{acc.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {accCurrency} · Awal{" "}
                            <CurrencyDisplay
                              amount={Number(acc.initial_balance ?? 0)}
                              currency={accCurrency}
                              size="sm"
                              tone="neutral"
                            />
                          </p>
                        </div>
                        <CurrencyDisplay
                          amount={balanceMap.get(acc.account_id) ?? 0}
                          currency={accCurrency}
                          tone="auto"
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="font-heading">Anggaran aktif</CardTitle>
                <CardDescription>Realisasi pengeluaran.</CardDescription>
              </div>
              <Link
                href="/budgets"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Kelola
                <ArrowUpRight className="ml-1 size-4" />
              </Link>
            </CardHeader>
            <CardContent>
              {budgetRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada anggaran aktif.
                </p>
              ) : (
                <ul className="space-y-4">
                  {budgetRows.map((b) => (
                    <li key={b.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{b.name}</span>
                        <span
                          className={
                            b.over ? "text-expense" : "text-muted-foreground"
                          }
                        >
                          {b.pct}%
                        </span>
                      </div>
                      <Progress value={b.pct} />
                      <p className="text-xs text-muted-foreground">
                        <CurrencyDisplay
                          amount={b.spent}
                          currency={defaultCurrency}
                          size="sm"
                          tone={b.over ? "expense" : "neutral"}
                        />{" "}
                        dari{" "}
                        <CurrencyDisplay
                          amount={b.limit}
                          currency={defaultCurrency}
                          size="sm"
                          tone="neutral"
                        />
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="font-heading">Target tabungan</CardTitle>
                <CardDescription>Progres target aktif.</CardDescription>
              </div>
              <Link
                href="/saving-goals"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Kelola
                <ArrowUpRight className="ml-1 size-4" />
              </Link>
            </CardHeader>
            <CardContent>
              {goalRows.length === 0 ? (
                <EmptyState
                  icon={PiggyBank}
                  title="Belum ada target aktif"
                  description="Buat target tabungan untuk memantau progresnya di sini."
                />
              ) : (
                <ul className="space-y-4">
                  {goalRows.map((g) => (
                    <li key={g.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{g.name}</span>
                        <span className="text-muted-foreground">{g.pct}%</span>
                      </div>
                      <Progress value={g.pct} />
                      <p className="text-xs text-muted-foreground">
                        <CurrencyDisplay
                          amount={g.saved}
                          currency={defaultCurrency}
                          size="sm"
                          tone="income"
                        />{" "}
                        dari{" "}
                        <CurrencyDisplay
                          amount={g.target}
                          currency={defaultCurrency}
                          size="sm"
                          tone="neutral"
                        />
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Ringkasan"
        description="Pantau posisi saldo rekening dan arus kas keuangan Anda secara ringkas."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <OverviewContent />
      </Suspense>
    </div>
  );
}
