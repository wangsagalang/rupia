import type { ReactNode } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { BudgetGoalCard } from "@/components/shared/budget-goal-card";
import { EmptyStateAction } from "@/components/shared/empty-state-action";
import { StatBlock } from "@/components/shared/stat-block";
import { cn } from "@/lib/utils";

export interface SavingGoalRecord {
  id: string;
  name?: string | null;
  title?: string | null;
  target_amount?: number | string | null;
  current_amount?: number | string | null;
  target_date?: string | null;
  deadline?: string | null;
  note?: string | null;
  status?: string | null;
  is_archived?: boolean | null;
}

export interface GoalContributionRecord {
  id: string;
  goal_id: string;
  amount: number | string;
  contributed_on?: string | null;
  note?: string | null;
}

interface SavingGoalsOverviewProps {
  goals: SavingGoalRecord[];
  contributions?: GoalContributionRecord[];
  defaultCurrency?: string;
  onCreateGoal?: () => void;
  renderGoalActions?: (goal: SavingGoalRecord) => ReactNode;
  className?: string;
}

export function SavingGoalsOverview({
  goals,
  contributions = [],
  defaultCurrency = "IDR",
  onCreateGoal,
  renderGoalActions,
  className,
}: SavingGoalsOverviewProps) {
  const activeGoals = goals.filter(
    (g) => g.is_archived !== true && g.status !== "cancelled",
  );

  const contributionTotals = new Map<string, number>();
  for (const item of contributions) {
    const val = Number(item.amount || 0);
    if (Number.isFinite(val)) {
      contributionTotals.set(
        item.goal_id,
        (contributionTotals.get(item.goal_id) ?? 0) + val,
      );
    }
  }

  const rows = activeGoals.map((goal) => {
    const targetAmount = Number(goal.target_amount || 0);
    const storedCurrent = Number(goal.current_amount || 0);
    const summedContrib = contributionTotals.get(goal.id) ?? 0;
    const currentAmount = storedCurrent > 0 ? storedCurrent : summedContrib;

    return {
      goal,
      name: goal.name?.trim() || goal.title?.trim() || "Target Tabungan",
      targetAmount: Number.isFinite(targetAmount) ? targetAmount : 0,
      currentAmount: Number.isFinite(currentAmount) ? currentAmount : 0,
      targetDate: goal.target_date ?? goal.deadline ?? null,
    };
  });

  const totalCollected = rows.reduce((sum, r) => sum + r.currentAmount, 0);
  const totalTarget = rows.reduce((sum, r) => sum + r.targetAmount, 0);
  const completedCount = rows.filter(
    (r) => r.targetAmount > 0 && r.currentAmount >= r.targetAmount,
  ).length;

  return (
    <div className={cn("space-y-6", className)}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatBlock
          label="Total dana terkumpul"
          value={
            <AmountText
              value={totalCollected}
              currency={defaultCurrency}
              tone="income"
            />
          }
          sublabel={`${rows.length} target aktif`}
          accent="income"
        />

        <StatBlock
          label="Akumulasi target dana"
          value={<AmountText value={totalTarget} currency={defaultCurrency} />}
          sublabel="Semua target aktif"
          accent="forest"
        />

        <StatBlock
          label="Target tercapai"
          value={`${completedCount} / ${rows.length}`}
          sublabel={`${contributions.length} catatan setoran`}
          accent="sage"
        />
      </div>

      <section aria-label="Ringkasan target tabungan" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
            Progres Target Tabungan
          </h2>
          <span className="text-xs text-muted-foreground">
            {rows.length} target
          </span>
        </div>

        {rows.length === 0 ? (
          <EmptyStateAction
            title="Belum ada target tabungan aktif"
            description="Buat target baru, lalu catat setoranmu biar progresnya kelihatan."
            actionLabel={onCreateGoal ? "Buat target tabungan" : undefined}
            onAction={onCreateGoal}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {rows.map(
              ({ goal, name, currentAmount, targetAmount, targetDate }) => (
                <BudgetGoalCard
                  key={goal.id}
                  title={name}
                  subtitle={goal.note ?? null}
                  currentAmount={currentAmount}
                  targetAmount={targetAmount}
                  currency={defaultCurrency}
                  targetDate={targetDate}
                  actions={renderGoalActions ? renderGoalActions(goal) : null}
                />
              ),
            )}
          </div>
        )}
      </section>
    </div>
  );
}
