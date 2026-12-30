import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LedgerDashboard,
  type DashboardAccount,
  type DashboardActivity,
  type DashboardGoal,
  type DashboardRow,
  type DashboardSeries,
} from "@/features/dashboard/components/ledger-dashboard";
import { RecurringIncomeSync } from "@/features/recurring-incomes/components/recurring-income-sync";
import {
  buildBalanceSeries,
  type BalanceSeriesPoint,
} from "@/lib/analytics/balance-series";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { daysAgoKey } from "@/lib/date-utils";
import { formatDate, formatShortDate, toDateKey } from "@/lib/format";
import { isScheduleDueOn } from "@/lib/recurring";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Ringkasan" };

function toChartSeries(points: BalanceSeriesPoint[]): DashboardSeries {
  return {
    values: points.map((point) => point.balance),
    labels: points.map((point) => formatShortDate(point.dateKey)),
  };
}

async function OverviewContent() {
  // Date/today harus dihitung per request, bukan saat prerender.
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  // Grafik terpanjang hanya 1 tahun; jangan ambil seluruh riwayat.
  const oneYearAgoKey = daysAgoKey(367);

  const [
    profileResult,
    balancesResult,
    transactionsResult,
    categoriesResult,
    goalsResult,
    contributionsResult,
    schedulesResult,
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
    fetchAllRows((from, to) =>
      supabase
        .from("transactions")
        .select(
          "id, type, amount, occurred_on, note, category_id, account_id, transfer_account_id, created_at",
        )
        .eq("user_id", userId)
        .gte("occurred_on", oneYearAgoKey)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    ),
    supabase.from("categories").select("id, name").eq("is_archived", false),
    supabase
      .from("saving_goals")
      .select("id, name, target_amount, status")
      .eq("user_id", userId)
      .eq("status", "active"),
    fetchAllRows((from, to) =>
      supabase
        .from("goal_contributions")
        .select("goal_id, amount")
        .eq("user_id", userId)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    supabase
      .from("recurring_incomes")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("created_at", { ascending: true }),
  ]);

  if (
    profileResult.error ||
    balancesResult.error ||
    transactionsResult.error ||
    categoriesResult.error ||
    goalsResult.error ||
    contributionsResult.error ||
    schedulesResult.error
  ) {
    return (
      <ErrorState
        title="Ringkasan tidak dapat dimuat"
        description="Sebagian data keuangan gagal diambil. Muat ulang halaman untuk mencoba lagi."
      />
    );
  }

  const profile = profileResult.data;
  const balances = balancesResult.data;
  const transactions = transactionsResult.data;
  const categories = categoriesResult.data;
  const goals = goalsResult.data;
  const contributions = contributionsResult.data;
  const schedules = schedulesResult.data;

  const timeZone = profile?.timezone || DEFAULT_TIMEZONE;
  const todayKey =
    toDateKey(new Date(), timeZone) ?? new Date().toISOString().slice(0, 10);
  const monthPrefix = todayKey.slice(0, 7);

  const activeBalances = (balances ?? []).filter((b) => !b.is_archived);
  const totalBalance = activeBalances.reduce(
    (acc, item) => acc + (Number(item.current_balance) || 0),
    0,
  );

  const txList = transactions ?? [];
  const monthlyIncome = txList
    .filter((t) => t.occurred_on.startsWith(monthPrefix) && t.type === "income")
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const monthlyExpense = txList
    .filter(
      (t) => t.occurred_on.startsWith(monthPrefix) && t.type === "expense",
    )
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const monthlyNet = monthlyIncome - monthlyExpense;

  const accountMap = new Map(
    activeBalances.map((b) => [b.account_id ?? "", b]),
  );

  const scheduleRows: DashboardRow[] = (schedules ?? []).map((s) => {
    const dueToday = isScheduleDueOn(s, todayKey);
    const acc = accountMap.get(s.account_id);
    return {
      code: s.frequency === "monthly" ? "BLN" : "HAR",
      title: s.title,
      sub: `${s.frequency === "monthly" ? "Bulanan" : "Harian"} · ${acc?.name ?? "Rekening"}`,
      amount: Number(s.amount) || 0,
      status: dueToday ? "Hari Ini" : "Aktif",
      kind: "schedule",
    };
  });

  const rows: DashboardRow[] = scheduleRows;

  const savedByGoal = new Map<string, number>();
  for (const c of contributions ?? []) {
    savedByGoal.set(
      c.goal_id,
      (savedByGoal.get(c.goal_id) ?? 0) + (Number(c.amount) || 0),
    );
  }

  const dashboardGoals: DashboardGoal[] = (goals ?? []).map((g) => ({
    name: g.name,
    saved: savedByGoal.get(g.id) ?? 0,
    target: Number(g.target_amount) || 0,
  }));

  const currency = profile?.currency ?? "IDR";

  const dashboardAccounts: DashboardAccount[] = activeBalances
    .map((b) => ({
      id: b.account_id ?? "",
      name: b.name ?? "Rekening",
      type: b.type ?? "other",
      balance: Number(b.current_balance) || 0,
      currency: b.currency ?? currency,
    }))
    .filter((account) => account.id)
    .sort((a, b) => b.balance - a.balance);

  const categoryNameById = new Map(
    (categories ?? []).map((category) => [category.id, category.name]),
  );

  const activities: DashboardActivity[] = txList.slice(0, 6).map((tx) => {
    const categoryName = tx.category_id
      ? (categoryNameById.get(tx.category_id) ?? null)
      : null;
    const accountName = accountMap.get(tx.account_id ?? "")?.name ?? null;
    const fallbackTitle =
      categoryName ??
      (tx.type === "income"
        ? "Pemasukan"
        : tx.type === "expense"
          ? "Pengeluaran"
          : "Transfer");

    return {
      id: tx.id,
      title: tx.note?.trim() || fallbackTitle,
      type: tx.type,
      amount: Number(tx.amount) || 0,
      categoryName,
      accountName,
      occurredOn: tx.occurred_on,
    };
  });

  const history = buildBalanceSeries(
    todayKey,
    totalBalance,
    txList,
    new Set(accountMap.keys()),
  );
  const series = {
    "1B": toChartSeries(history["1B"]),
    "3B": toChartSeries(history["3B"]),
    "6B": toChartSeries(history["6B"]),
    "1T": toChartSeries(history["1T"]),
  };
  const displayName = profile?.display_name?.trim() || "Sobat Rupia";

  return (
    <div className="space-y-6">
      <RecurringIncomeSync />
      <LedgerDashboard
        userName={displayName}
        totalBalance={totalBalance}
        monthlyIncome={monthlyIncome}
        monthlyExpense={monthlyExpense}
        monthlyNet={monthlyNet}
        currency={currency}
        rows={rows}
        goals={dashboardGoals}
        accounts={dashboardAccounts}
        activities={activities}
        series={series}
        todayLabel={formatDate(new Date(), timeZone)}
      />
    </div>
  );
}

export default function OverviewPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Buku kas"
        title="Ringkasan"
        description="Posisi saldo, uang yang masuk, dan target tabunganmu hari ini."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-md" />}>
        <OverviewContent />
      </Suspense>
    </div>
  );
}
