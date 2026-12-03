"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PauseCircle, PiggyBank, PlayCircle, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import {
  createBudgetAction,
  deleteBudgetAction,
  toggleBudgetActiveAction,
} from "@/features/budgets/actions";
import { applyFieldErrors } from "@/lib/forms";
import {
  createBudgetSchema,
  type CreateBudgetValues,
} from "@/lib/validations/budgets";
import type { Tables } from "@/types/db";

type BudgetRow = Tables<"budgets">;
type CategoryRow = Tables<"categories">;
type ExpenseTxRow = Pick<
  Tables<"transactions">,
  "amount" | "category_id" | "occurred_on"
>;

const PERIOD_LABELS: Record<BudgetRow["period"], string> = {
  weekly: "Mingguan",
  monthly: "Bulanan",
  yearly: "Tahunan",
};

function computeBudgetSpent(budget: BudgetRow, expenses: ExpenseTxRow[]) {
  return expenses
    .filter((tx) => {
      if (tx.occurred_on < budget.starts_on) return false;
      if (budget.ends_on && tx.occurred_on > budget.ends_on) return false;
      if (budget.category_id && tx.category_id !== budget.category_id) {
        return false;
      }
      return true;
    })
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
}

interface BudgetsClientProps {
  budgets: BudgetRow[];
  categories: CategoryRow[];
  expenses: ExpenseTxRow[];
  defaultCurrency: string;
}

export function BudgetsClient({
  budgets,
  categories,
  expenses,
  defaultCurrency,
}: BudgetsClientProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();

  const firstDayOfMonth = `${new Date().toISOString().slice(0, 7)}-01`;

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateBudgetValues>({
    resolver: zodResolver(createBudgetSchema) as Resolver<CreateBudgetValues>,
    defaultValues: {
      categoryId: "",
      amount: 0,
      period: "monthly",
      startsOn: firstDayOfMonth,
      endsOn: "",
    },
  });

  const selectedCategoryId = useWatch({ control, name: "categoryId" });
  const selectedPeriod = useWatch({ control, name: "period" });

  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));
  const selectedCategoryLabel = selectedCategoryId
    ? categoryMap.get(selectedCategoryId)?.name
    : "Semua Pengeluaran";

  const activeBudgets = budgets.filter((b) => b.is_active);
  const totalAllocated = activeBudgets.reduce(
    (sum, b) => sum + Number(b.amount || 0),
    0,
  );
  const totalSpent = activeBudgets.reduce(
    (sum, b) => sum + computeBudgetSpent(b, expenses),
    0,
  );

  const onSubmit = (values: CreateBudgetValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await createBudgetAction(values);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
        return;
      }
      setNotice({ type: "success", text: result.message });
      reset({
        categoryId: "",
        amount: 0,
        period: values.period,
        startsOn: values.startsOn,
        endsOn: "",
      });
    });
  };

  const handleToggleActive = (budgetId: string, nextActive: boolean) => {
    setNotice(null);
    startTransition(async () => {
      const result = await toggleBudgetActiveAction(budgetId, nextActive);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        return;
      }
      setNotice({ type: "success", text: result.message });
    });
  };

  const handleDelete = (budgetId: string) => {
    setNotice(null);
    startTransition(async () => {
      const result = await deleteBudgetAction(budgetId);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        return;
      }
      setNotice({ type: "success", text: result.message });
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total anggaran aktif</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalAllocated}
                currency={defaultCurrency}
                size="lg"
                tone="auto"
              />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Terpakai pada periode</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalSpent}
                currency={defaultCurrency}
                size="lg"
                tone="expense"
              />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sisa ruang anggaran</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalAllocated - totalSpent}
                currency={defaultCurrency}
                size="lg"
                tone="auto"
                signed
              />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <FormNotice notice={notice} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="font-heading">Buat anggaran</CardTitle>
            <CardDescription>
              Tetapkan batas pengeluaran per kategori atau keseluruhan periode.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="categoryId">Kategori pengeluaran</Label>
                <Select
                  value={selectedCategoryId ?? ""}
                  onValueChange={(val) =>
                    setValue("categoryId", val ?? "", { shouldValidate: true })
                  }
                >
                  <SelectTrigger id="categoryId" className="w-full">
                    <SelectValue placeholder="Semua Pengeluaran">
                      {selectedCategoryLabel}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Semua Pengeluaran</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="period">Periode</Label>
                <Select
                  value={selectedPeriod}
                  onValueChange={(val) =>
                    setValue("period", val as CreateBudgetValues["period"], {
                      shouldValidate: true,
                    })
                  }
                >
                  <SelectTrigger id="period" className="w-full">
                    <SelectValue placeholder="Pilih periode">
                      {PERIOD_LABELS[selectedPeriod]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PERIOD_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.period && (
                  <p className="text-xs text-expense">
                    {errors.period.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="amount">Batas nominal</Label>
                <Input
                  id="amount"
                  type="number"
                  min="1"
                  step="any"
                  inputMode="decimal"
                  aria-invalid={Boolean(errors.amount)}
                  {...register("amount")}
                />
                {errors.amount && (
                  <p className="text-xs text-expense">
                    {errors.amount.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="startsOn">Mulai tanggal</Label>
                  <Input
                    id="startsOn"
                    type="date"
                    aria-invalid={Boolean(errors.startsOn)}
                    {...register("startsOn")}
                  />
                  {errors.startsOn && (
                    <p className="text-xs text-expense">
                      {errors.startsOn.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="endsOn">Selesai (opsional)</Label>
                  <Input
                    id="endsOn"
                    type="date"
                    aria-invalid={Boolean(errors.endsOn)}
                    {...register("endsOn")}
                  />
                  {errors.endsOn && (
                    <p className="text-xs text-expense">
                      {errors.endsOn.message}
                    </p>
                  )}
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? "Menyimpan…" : "Simpan anggaran"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-heading">Daftar anggaran</CardTitle>
            <CardDescription>
              Progres realisasi pengeluaran dihitung otomatis dari catatan
              transaksi Anda.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {budgets.length === 0 ? (
              <EmptyState
                icon={PiggyBank}
                title="Belum ada anggaran"
                description="Buat anggaran pertama Anda untuk mengendalikan pengeluaran bulanan atau mingguan."
              />
            ) : (
              <ul className="divide-y">
                {budgets.map((budget) => {
                  const category = budget.category_id
                    ? categoryMap.get(budget.category_id)
                    : null;
                  const limit = Number(budget.amount || 0);
                  const spent = computeBudgetSpent(budget, expenses);
                  const pct =
                    limit > 0
                      ? Math.min(100, Math.round((spent / limit) * 100))
                      : 0;
                  const isOver = spent > limit;

                  return (
                    <li
                      key={budget.id}
                      className="space-y-3 py-4 first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">
                              {category?.name ?? "Semua Pengeluaran"}
                            </span>
                            <Badge variant="secondary">
                              {PERIOD_LABELS[budget.period]}
                            </Badge>
                            {!budget.is_active ? (
                              <Badge variant="outline">Nonaktif</Badge>
                            ) : null}
                            {isOver ? (
                              <Badge className="bg-expense-soft text-expense">
                                Melebihi batas
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Berlaku sejak {budget.starts_on}
                            {budget.ends_on ? ` s.d. ${budget.ends_on}` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() =>
                              handleToggleActive(budget.id, !budget.is_active)
                            }
                            aria-label={
                              budget.is_active
                                ? "Nonaktifkan anggaran"
                                : "Aktifkan anggaran"
                            }
                          >
                            {budget.is_active ? (
                              <PauseCircle className="size-4 text-muted-foreground" />
                            ) : (
                              <PlayCircle className="size-4 text-muted-foreground" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() => handleDelete(budget.id)}
                            aria-label="Hapus anggaran"
                          >
                            <Trash2 className="size-4 text-muted-foreground" />
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Progress value={pct} />
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>
                            Terpakai{" "}
                            <CurrencyDisplay
                              amount={spent}
                              currency={defaultCurrency}
                              size="sm"
                              tone={isOver ? "expense" : "neutral"}
                            />{" "}
                            dari{" "}
                            <CurrencyDisplay
                              amount={limit}
                              currency={defaultCurrency}
                              size="sm"
                              tone="neutral"
                            />
                          </span>
                          <span>{pct}%</span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
