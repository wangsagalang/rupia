import type { ReactNode } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { BudgetGoalCard } from "@/components/shared/budget-goal-card";
import { EmptyStateAction } from "@/components/shared/empty-state-action";
import { StatBlock } from "@/components/shared/stat-block";
import {
  calculateBudgetSpent,
  isTransactionInBudget,
  type BudgetRecord,
  type TransactionRecord,
} from "@/lib/finance-queries";
import { cn } from "@/lib/utils";

export interface SavingGoalItem {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate?: string | Date | null;
  note?: string | null;
}

interface BudgetsGoalsOverviewProps {
  budgets: BudgetRecord[];
  transactions: TransactionRecord[];
  savingGoals?: SavingGoalItem[];
  categoryNamesById?: Record<string, string>;
  defaultCurrency?: string;
  referenceDate?: Date;
  timeZone?: string;
  onCreateBudget?: () => void;
  onCreateGoal?: () => void;
  renderBudgetActions?: (budget: BudgetRecord) => ReactNode;
  renderGoalActions?: (goal: SavingGoalItem) => ReactNode;
  className?: string;
}

export function BudgetsGoalsOverview({
  budgets,
  transactions,
  savingGoals = [],
  categoryNamesById = {},
  defaultCurrency = "IDR",
  referenceDate = new Date(),
  timeZone = "Asia/Jakarta",
  onCreateBudget,
  onCreateGoal,
  renderBudgetActions,
  renderGoalActions,
  className,
}: BudgetsGoalsOverviewProps) {
  const activeBudgets = budgets.filter((b) => b.is_active !== false);

  const budgetRows = activeBudgets.map((budget) => {
    const spent = calculateBudgetSpent(
      budget,
      transactions,
      referenceDate,
      timeZone,
    );
    const limit = Number.isFinite(budget.amount) ? Number(budget.amount) : 0;
    const categoryLabel =
      (budget.category_id && categoryNamesById[budget.category_id]) ||
      "Semua kategori";
    const periodLabel = budget.period ? String(budget.period) : "monthly";

    return {
      budget,
      spent,
      limit,
      categoryLabel,
      periodLabel,
    };
  });

  const totalBudgetLimit = budgetRows.reduce((sum, r) => sum + r.limit, 0);
  const seenExpenses = new Set<string>();
  let totalBudgetSpent = 0;
  for (const tx of transactions) {
    if (
      !activeBudgets.some((budget) =>
        isTransactionInBudget(budget, tx, referenceDate, timeZone),
      )
    ) {
      continue;
    }
    const key = tx.id ?? `${tx.occurred_on}-${tx.category_id}-${tx.amount}`;
    if (seenExpenses.has(key)) continue;
    seenExpenses.add(key);
    totalBudgetSpent += Number(tx.amount) || 0;
  }

  const totalGoalTarget = savingGoals.reduce(
    (sum, g) => sum + (Number.isFinite(g.targetAmount) ? g.targetAmount : 0),
    0,
  );
  const totalGoalCurrent = savingGoals.reduce(
    (sum, g) => sum + (Number.isFinite(g.currentAmount) ? g.currentAmount : 0),
    0,
  );

  return (
    <div className={cn("space-y-8", className)}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatBlock
          label="Total batas anggaran aktif"
          value={
            <AmountText value={totalBudgetLimit} currency={defaultCurrency} />
          }
          sublabel={`${budgetRows.length} anggaran aktif`}
          accent="forest"
        />

        <StatBlock
          label="Terpakai pada periode aktif"
          value={
            <AmountText
              value={totalBudgetSpent}
              currency={defaultCurrency}
              tone="expense"
            />
          }
          sublabel="Dihitung pakai zona waktu Asia/Jakarta"
          accent="expense"
        />

        <StatBlock
          label="Target tabungan terkumpul"
          value={
            <AmountText
              value={totalGoalCurrent}
              currency={defaultCurrency}
              tone="income"
            />
          }
          sublabel={`${savingGoals.length} target tabungan`}
          accent="income"
        />

        <StatBlock
          label="Total target tabungan"
          value={
            <AmountText value={totalGoalTarget} currency={defaultCurrency} />
          }
          sublabel="Gabungan semua target aktif"
          accent="sage"
        />
      </div>

      <section aria-label="Daftar anggaran" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
            Anggaran Aktif
          </h2>
          <span className="text-xs text-muted-foreground">
            {budgetRows.length} anggaran
          </span>
        </div>

        {budgetRows.length === 0 ? (
          <EmptyStateAction
            title="Belum ada anggaran aktif"
            description="Pasang batas pengeluaran per kategori biar arus kas tetap aman."
            actionLabel={onCreateBudget ? "Buat anggaran" : undefined}
            onAction={onCreateBudget}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {budgetRows.map(
              ({ budget, spent, limit, categoryLabel, periodLabel }) => (
                <BudgetGoalCard
                  key={budget.id}
                  title={categoryLabel}
                  subtitle={`Periode: ${periodLabel}`}
                  currentAmount={spent}
                  targetAmount={limit}
                  currency={defaultCurrency}
                  statusLabel="Aktif"
                  actions={
                    renderBudgetActions ? renderBudgetActions(budget) : null
                  }
                />
              ),
            )}
          </div>
        )}
      </section>

      <section aria-label="Daftar target tabungan" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
            Target Tabungan
          </h2>
          <span className="text-xs text-muted-foreground">
            {savingGoals.length} target
          </span>
        </div>

        {savingGoals.length === 0 ? (
          <EmptyStateAction
            title="Belum ada target tabungan"
            description="Buat target baru, lalu catat setoranmu biar progresnya kelihatan."
            actionLabel={onCreateGoal ? "Buat target tabungan" : undefined}
            onAction={onCreateGoal}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {savingGoals.map((goal) => (
              <BudgetGoalCard
                key={goal.id}
                title={goal.name}
                subtitle={goal.note ?? null}
                currentAmount={goal.currentAmount}
                targetAmount={goal.targetAmount}
                currency={defaultCurrency}
                targetDate={goal.targetDate ?? null}
                actions={renderGoalActions ? renderGoalActions(goal) : null}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
