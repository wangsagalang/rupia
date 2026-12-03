import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Compass, Target } from "lucide-react";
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
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Perjalanan Keuangan" };

const GOAL_STATUS_LABELS: Record<string, string> = {
  active: "Aktif",
  completed: "Tercapai",
  paused: "Dijeda",
  cancelled: "Dibatalkan",
};

async function FinancialJourneyContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [
    { data: profile },
    { data: accounts },
    { data: goals },
    { data: contributions },
    { data: budgets },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, life_stage, currency")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("accounts")
      .select("id, name, initial_balance, is_archived, currency")
      .eq("user_id", userId),
    supabase
      .from("saving_goals")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("goal_contributions")
      .select("goal_id, amount, contributed_on")
      .eq("user_id", userId),
    supabase
      .from("budgets")
      .select("id, amount, period, is_active")
      .eq("user_id", userId),
  ]);

  const defaultCurrency = profile?.currency ?? "IDR";
  const activeAccounts = (accounts ?? []).filter((a) => !a.is_archived);
  const initialTotal = activeAccounts.reduce(
    (sum, a) => sum + Number(a.initial_balance || 0),
    0,
  );

  const savedByGoal = new Map<string, number>();
  for (const c of contributions ?? []) {
    savedByGoal.set(
      c.goal_id,
      (savedByGoal.get(c.goal_id) ?? 0) + Number(c.amount || 0),
    );
  }

  const goalList = goals ?? [];
  const totalSavedAllGoals = goalList.reduce(
    (sum, g) => sum + (savedByGoal.get(g.id) ?? 0),
    0,
  );
  const completedCount = goalList.filter(
    (g) => g.status === "completed",
  ).length;
  const activeBudgetCount = (budgets ?? []).filter((b) => b.is_active).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Saldo awal rekening aktif</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={initialTotal}
                currency={defaultCurrency}
                size="lg"
                tone="auto"
              />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Akumulasi setoran target</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalSavedAllGoals}
                currency={defaultCurrency}
                size="lg"
                tone="income"
              />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Target tercapai</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {completedCount} / {goalList.length}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Anggaran aktif</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {activeBudgetCount} rencana
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="font-heading">
              Peta capaian target tabungan
            </CardTitle>
            <CardDescription>
              Progres setiap tujuan finansial beserta tenggat waktu dan status.
            </CardDescription>
          </div>
          <Link
            href="/saving-goals"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Kelola target
            <ArrowUpRight className="ml-1 size-4" />
          </Link>
        </CardHeader>
        <CardContent>
          {goalList.length === 0 ? (
            <EmptyState
              icon={Target}
              title="Belum ada target tabungan"
              description="Mulai tetapkan target tabungan di halaman Target Tabungan untuk memantau perjalanan finansial Anda."
            />
          ) : (
            <ul className="divide-y">
              {goalList.map((goal) => {
                const target = Number(goal.target_amount || 0);
                const saved = savedByGoal.get(goal.id) ?? 0;
                const pct =
                  target > 0
                    ? Math.min(100, Math.round((saved / target) * 100))
                    : 0;

                return (
                  <li
                    key={goal.id}
                    className="space-y-2.5 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Compass className="size-4 text-muted-foreground" />
                        <span className="font-medium">{goal.name}</span>
                        <Badge variant="secondary">
                          {GOAL_STATUS_LABELS[goal.status] ?? goal.status}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {goal.target_date
                          ? `Target ${goal.target_date}`
                          : "Tanpa tenggat tanggal"}
                      </span>
                    </div>

                    <Progress value={pct} />

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        <CurrencyDisplay
                          amount={saved}
                          currency={defaultCurrency}
                          size="sm"
                          tone="income"
                        />{" "}
                        /{" "}
                        <CurrencyDisplay
                          amount={target}
                          currency={defaultCurrency}
                          size="sm"
                          tone="neutral"
                        />
                      </span>
                      <span>{pct}% tercapai</span>
                    </div>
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

export default function FinancialJourneyPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Perjalanan Keuangan"
        description="Pantau progres target tabungan, kesiapan anggaran, dan tonggak keuangan Anda."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <FinancialJourneyContent />
      </Suspense>
    </div>
  );
}
