import { ErrorState } from "@/components/shared/error-state";
import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowUpRight, Target } from "lucide-react";
import { Suspense } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { DateText } from "@/components/shared/date-text";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatBlock } from "@/components/shared/stat-block";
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
import { fetchAllRows } from "@/lib/supabase/paginate";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Perjalanan Keuangan" };

const GOAL_STATUS_LABELS: Record<string, string> = {
  active: "Aktif",
  completed: "Tercapai",
  paused: "Dijeda",
  cancelled: "Dibatalkan",
};

async function FinancialJourneyContent() {
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [
    { data: profile, error: profileError },
    { data: accounts, error: accountsError },
    { data: goals, error: goalsError },
    { data: contributions, error: contribError },
    { data: budgets, error: budgetsError },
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
    fetchAllRows((from, to) =>
      supabase
        .from("goal_contributions")
        .select("id, goal_id, amount, contributed_on")
        .eq("user_id", userId)
        .order("contributed_on", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    ),
    supabase
      .from("budgets")
      .select("id, amount, period, is_active")
      .eq("user_id", userId),
  ]);

  if (
    profileError ||
    accountsError ||
    goalsError ||
    contribError ||
    budgetsError
  ) {
    return (
      <ErrorState
        title="Gagal memuat perjalanan keuangan"
        description="Data profil, rekening, target tabungan, atau anggaran gagal dimuat. Coba muat ulang halaman."
      />
    );
  }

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
  const totalTargetAllGoals = goalList.reduce(
    (sum, g) => sum + Number(g.target_amount || 0),
    0,
  );
  const completedCount = goalList.filter(
    (g) => g.status === "completed",
  ).length;
  const activeBudgetCount = (budgets ?? []).filter((b) => b.is_active).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatBlock
          label="Saldo awal rekening aktif"
          value={
            <AmountText
              value={initialTotal}
              currency={defaultCurrency}
              tone="auto"
            />
          }
          sublabel={`${activeAccounts.length} rekening aktif`}
          accent="forest"
        />

        <StatBlock
          label="Akumulasi setoran target"
          value={
            <AmountText
              value={totalSavedAllGoals}
              currency={defaultCurrency}
              tone="income"
            />
          }
          sublabel={`Dari ${goalList.length} target tabungan`}
          accent="income"
        />

        <StatBlock
          label="Target tercapai"
          value={`${completedCount} / ${goalList.length}`}
          sublabel="Status capaian tujuan"
          accent="sage"
        />

        <StatBlock
          label="Anggaran aktif"
          value={`${activeBudgetCount} rencana`}
          sublabel={
            totalTargetAllGoals > 0
              ? `Target dana ${defaultCurrency}`
              : "Belum ada batas target"
          }
          accent="forest"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="font-heading">
              Progres target tabungan
            </CardTitle>
            <CardDescription>
              Target, tenggat, dan status tiap tujuan.
            </CardDescription>
          </div>
          <Link
            href="/saving-goals"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Kelola target
            <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          {goalList.length === 0 ? (
            <EmptyState
              icon={Target}
              title="Belum ada target tabungan"
              description="Buat target tabungan supaya progres perjalanan keuanganmu kelihatan."
            />
          ) : (
            <div className="space-y-4">
              {goalList.map((goal) => {
                const target = Number(goal.target_amount || 0);
                const saved = savedByGoal.get(goal.id) ?? 0;
                const pct =
                  target > 0
                    ? Math.min(100, Math.round((saved / target) * 100))
                    : 0;
                const statusLabel =
                  GOAL_STATUS_LABELS[String(goal.status ?? "active")] ??
                  String(goal.status ?? "Aktif");

                return (
                  <div
                    key={goal.id}
                    className="space-y-3 rounded-[1.25rem] border border-border/70 bg-card p-4 shadow-[var(--shadow-card)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground">
                            {goal.name || "Target Tabungan"}
                          </p>
                          <Badge variant="secondary">{statusLabel}</Badge>
                        </div>
                        {goal.target_date ? (
                          <p className="text-xs text-muted-foreground">
                            Target tanggal:{" "}
                            <DateText
                              value={goal.target_date}
                              variant="medium"
                            />
                          </p>
                        ) : null}
                      </div>

                      <div className="text-right text-xs sm:text-sm">
                        <span className="font-medium text-foreground">
                          <CurrencyDisplay
                            amount={saved}
                            currency={defaultCurrency}
                          />
                        </span>
                        <span className="text-muted-foreground">
                          {" "}
                          /{" "}
                          <CurrencyDisplay
                            amount={target}
                            currency={defaultCurrency}
                          />
                        </span>
                        <span className="ml-2 text-muted-foreground">
                          ({pct}%)
                        </span>
                      </div>
                    </div>
                    <Progress value={pct} />
                  </div>
                );
              })}
            </div>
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
        eyebrow="Analitik"
        title="Perjalanan Keuangan"
        description="Lihat perjalanan keuanganmu dari saldo awal sampai target jangka panjang."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-md" />}>
        <FinancialJourneyContent />
      </Suspense>
    </div>
  );
}
