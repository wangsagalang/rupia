import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DarkDashboard,
  type DashboardGoal,
  type DashboardRow,
} from "@/features/dashboard/components/dark-dashboard";
import { RecurringIncomeSync } from "@/features/recurring-incomes/components/recurring-income-sync";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { isScheduleDueOn } from "@/lib/recurring";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/db";

export const metadata: Metadata = { title: "Ringkasan" };

type SpanKey = "1B" | "3B" | "6B" | "1T";
type TxRow = Tables<"transactions">;

function shiftDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

function buildBalanceSeries(
  todayKey: string,
  currentTotal: number,
  txs: TxRow[],
): Record<SpanKey, number[]> {
  const netByDay = new Map<string, number>();
  for (const tx of txs) {
    if (!tx.occurred_on) continue;
    const amt = Number(tx.amount) || 0;
    const delta = tx.type === "income" ? amt : tx.type === "expense" ? -amt : 0;
    netByDay.set(tx.occurred_on, (netByDay.get(tx.occurred_on) ?? 0) + delta);
  }

  const buildSpan = (days: number, steps: number): number[] => {
    const startKey = shiftDateKey(todayKey, -(days - 1));
    let afterStartNet = 0;
    for (const [dayKey, delta] of netByDay.entries()) {
      if (dayKey >= startKey && dayKey <= todayKey) {
        afterStartNet += delta;
      }
    }
    const baseline = currentTotal - afterStartNet;
    const result: number[] = [];
    for (let s = 0; s < steps; s++) {
      const endSliceKey =
        steps === days
          ? shiftDateKey(todayKey, -(days - 1 - s))
          : shiftDateKey(
              startKey,
              Math.min(days - 1, Math.round(((s + 1) * (days - 1)) / steps)),
            );
      let sliceNet = 0;
      for (const [dayKey, delta] of netByDay.entries()) {
        if (dayKey >= startKey && dayKey <= endSliceKey) {
          sliceNet += delta;
        }
      }
      result.push(baseline + sliceNet);
    }
    return result;
  };

  return {
    "1B": buildSpan(30, 30),
    "3B": buildSpan(90, 12),
    "6B": buildSpan(180, 12),
    "1T": buildSpan(365, 12),
  };
}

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
    { data: goals },
    { data: contributions },
    { data: schedules },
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
      .order("created_at", { ascending: false })
      .range(0, 4999),
    supabase
      .from("saving_goals")
      .select("id, name, target_amount, status")
      .eq("user_id", userId)
      .eq("status", "active"),
    supabase
      .from("goal_contributions")
      .select("goal_id, amount")
      .eq("user_id", userId),
    supabase
      .from("recurring_incomes")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("created_at", { ascending: true }),
  ]);

  const timeZone = profile?.timezone || DEFAULT_TIMEZONE;
  const todayKey =
    toDateKey(new Date(), timeZone) ?? new Date().toISOString().slice(0, 10);
  const monthPrefix = todayKey.slice(0, 7);
  const prevMonthDate = new Date(`${monthPrefix}-01T00:00:00Z`);
  prevMonthDate.setUTCMonth(prevMonthDate.getUTCMonth() - 1);
  const prevMonthPrefix = prevMonthDate.toISOString().slice(0, 7);

  const activeBalances = (balances ?? []).filter((b) => !b.is_archived);
  const totalBalance = activeBalances.reduce(
    (acc, item) => acc + (Number(item.current_balance) || 0),
    0,
  );

  const txList = transactions ?? [];
  const monthNet = (prefix: string) =>
    txList
      .filter((t) => t.occurred_on.startsWith(prefix))
      .reduce((sum, t) => {
        const amt = Number(t.amount) || 0;
        if (t.type === "income") return sum + amt;
        if (t.type === "expense") return sum - amt;
        return sum;
      }, 0);

  const balanceDelta = monthNet(monthPrefix) - monthNet(prevMonthPrefix);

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
      income: true,
    };
  });

  const rows: DashboardRow[] =
    scheduleRows.length > 0
      ? scheduleRows
      : activeBalances.slice(0, 6).map((b) => ({
          code: (b.name ?? "RK").slice(0, 3).toUpperCase(),
          title: b.name ?? "Rekening",
          sub: b.type ?? "Saldo aktif",
          amount: Number(b.current_balance) || 0,
          status: "Aktif" as const,
          income: (Number(b.current_balance) || 0) >= 0,
        }));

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

  const series = buildBalanceSeries(todayKey, totalBalance, txList);
  const displayName = profile?.display_name?.trim() || "Galang";

  return (
    <div className="space-y-4">
      <RecurringIncomeSync />
      <DarkDashboard
        userName={displayName}
        totalBalance={totalBalance}
        balanceDelta={balanceDelta}
        rows={rows}
        goals={dashboardGoals}
        series={series}
      />
    </div>
  );
}

export default function OverviewPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Ringkasan"
        description="Pantau saldo, jadwal uang saku, target tabungan, dan tren arus kas Anda."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
        <OverviewContent />
      </Suspense>
    </div>
  );
}
