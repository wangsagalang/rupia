"use client";
import { formatDate } from "@/lib/format";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

import { getTodayKey } from "@/lib/date-utils";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  PauseCircle,
  Pencil,
  PiggyBank,
  PlayCircle,
  Trash2,
} from "lucide-react";
import { useState, useTransition } from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/shared/status-badge";
import { StatusProgress } from "@/components/shared/status-progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { CurrencyInput } from "@/components/shared/currency-input";
import { EmptyState } from "@/components/shared/empty-state";
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import {
  createBudgetAction,
  deleteBudgetAction,
  toggleBudgetActiveAction,
  updateBudgetAction,
} from "@/features/budgets/actions";
import { applyFieldErrors } from "@/lib/forms";
import {
  createBudgetSchema,
  updateBudgetSchema,
  type CreateBudgetValues,
  type UpdateBudgetValues,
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

function addPeriod(
  iso: string,
  period: BudgetRow["period"],
  steps: number,
): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  if (period === "weekly") {
    date.setUTCDate(date.getUTCDate() + 7 * steps);
  } else if (period === "monthly") {
    date.setUTCMonth(date.getUTCMonth() + steps);
  } else {
    date.setUTCFullYear(date.getUTCFullYear() + steps);
  }
  return date.toISOString().slice(0, 10);
}

export function currentBudgetWindow(budget: BudgetRow, today: string) {
  const anchor = budget.starts_on;
  if (!anchor || today < anchor) {
    const start = anchor || today;
    return { start, end: addPeriod(start, budget.period, 1) };
  }

  let i = 0;
  while (addPeriod(anchor, budget.period, i + 1) <= today) {
    i += 1;
    if (i > 1000) break;
  }

  return {
    start: addPeriod(anchor, budget.period, i),
    end: addPeriod(anchor, budget.period, i + 1),
  };
}

function computeBudgetSpent(
  budget: BudgetRow,
  expenses: ExpenseTxRow[],
  today: string,
) {
  const { start, end } = currentBudgetWindow(budget, today);
  return expenses
    .filter((tx) => {
      if (tx.occurred_on < start || tx.occurred_on >= end) return false;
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
  today: string;
}

export function BudgetsClient({
  budgets,
  categories,
  expenses,
  defaultCurrency,
  today,
}: BudgetsClientProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [editingBudget, setEditingBudget] = useState<BudgetRow | null>(null);
  const [deletingBudget, setDeletingBudget] = useState<BudgetRow | null>(null);
  const [isPending, startTransition] = useTransition();

  const safeToday = today || getTodayKey();
  const firstDayOfMonth = `${safeToday.slice(0, 7)}-01`;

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
      amount: "" as unknown as number,
      period: "monthly",
      startsOn: firstDayOfMonth,
      endsOn: "",
    },
  });

  const editForm = useForm<UpdateBudgetValues>({
    resolver: zodResolver(updateBudgetSchema) as Resolver<UpdateBudgetValues>,
    defaultValues: {
      id: "",
      categoryId: "",
      amount: "" as unknown as number,
      period: "monthly",
      startsOn: firstDayOfMonth,
      endsOn: "",
    },
  });

  const selectedCategoryId = useWatch({ control, name: "categoryId" });
  const selectedPeriod = useWatch({ control, name: "period" });

  const editCategoryId = useWatch({
    control: editForm.control,
    name: "categoryId",
  });
  const editPeriod = useWatch({ control: editForm.control, name: "period" });

  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));
  const selectedCategoryLabel = selectedCategoryId
    ? categoryMap.get(selectedCategoryId)?.name
    : "Semua Pengeluaran";

  const editCategoryLabel = editCategoryId
    ? categoryMap.get(editCategoryId)?.name
    : "Semua Pengeluaran";

  const activeBudgets = budgets.filter((b) => b.is_active);
  const totalAllocated = activeBudgets.reduce(
    (sum, b) => sum + Number(b.amount || 0),
    0,
  );
  const totalSpent = activeBudgets.reduce(
    (sum, b) => sum + computeBudgetSpent(b, expenses, safeToday),
    0,
  );
  const utilization =
    totalAllocated > 0
      ? Math.min(100, Math.round((totalSpent / totalAllocated) * 100))
      : 0;
  const overBudgets = activeBudgets.filter(
    (b) => computeBudgetSpent(b, expenses, safeToday) > Number(b.amount || 0),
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
        amount: "" as unknown as number,
        period: values.period,
        startsOn: values.startsOn,
        endsOn: "",
      });
    });
  };

  const openEditDialog = (budget: BudgetRow) => {
    setNotice(null);
    setEditingBudget(budget);
    editForm.reset({
      id: budget.id,
      categoryId: budget.category_id ?? "",
      amount: Number(budget.amount || 0),
      period: budget.period,
      startsOn: budget.starts_on,
      endsOn: budget.ends_on ?? "",
    });
  };

  const onEditSubmit = (values: UpdateBudgetValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await updateBudgetAction(values);
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(editForm.setError, result.fieldErrors);
        return;
      }
      setEditingBudget(null);
      setNotice({ type: "success", text: result.message });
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
      setDeletingBudget(null);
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
                tone="neutral"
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

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <Card className="xl:sticky xl:top-20 xl:col-span-3">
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
                <Controller
                  control={control}
                  name="amount"
                  render={({ field }) => (
                    <CurrencyInput
                      id="amount"
                      value={field.value}
                      onValueChange={(val) => field.onChange(val)}
                      aria-invalid={Boolean(errors.amount)}
                    />
                  )}
                />
                {errors.amount && (
                  <p className="text-xs text-expense">
                    {errors.amount.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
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
                {isPending ? "MenyimpanÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦" : "Simpan anggaran"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="xl:col-span-6">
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
                  const spent = computeBudgetSpent(budget, expenses, safeToday);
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
                            <StatusBadge variant="neutral">
                              {PERIOD_LABELS[budget.period]}
                            </StatusBadge>
                            {!budget.is_active ? (
                              <StatusBadge variant="warning">
                                Nonaktif
                              </StatusBadge>
                            ) : null}
                            {isOver ? (
                              <StatusBadge variant="expense">
                                Melebihi batas
                              </StatusBadge>
                            ) : null}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Berlaku sejak {formatDate(budget.starts_on, "UTC")}
                            {budget.ends_on
                              ? ` s.d. ${formatDate(budget.ends_on, "UTC")}`
                              : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() => openEditDialog(budget)}
                            aria-label="Edit anggaran"
                          >
                            <Pencil className="size-4 text-muted-foreground" />
                          </Button>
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
                            onClick={() => setDeletingBudget(budget)}
                            aria-label="Hapus anggaran"
                          >
                            <Trash2 className="size-4 text-muted-foreground" />
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <StatusProgress
                          current={spent}
                          target={limit}
                          label="Pemakaian anggaran"
                        />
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
        <div className="space-y-6 xl:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Sisa kuota</CardTitle>
              <CardDescription>
                Pemakaian seluruh anggaran aktif.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <StatusProgress
                current={totalSpent}
                target={totalAllocated}
                label="Total pemakaian"
                showBadge={false}
              />
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {utilization}% terpakai
                </span>
                <CurrencyDisplay
                  amount={Math.max(0, totalAllocated - totalSpent)}
                  currency={defaultCurrency}
                  size="sm"
                  tone="income"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Perlu perhatian</CardTitle>
              <CardDescription>
                Anggaran aktif yang melebihi batas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {overBudgets.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Semua anggaran masih dalam batas.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {overBudgets.map((b) => (
                    <li
                      key={b.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="font-medium">
                        {b.category_id
                          ? (categoryMap.get(b.category_id)?.name ?? "Kategori")
                          : "Semua Pengeluaran"}
                      </span>
                      <StatusBadge variant="expense">
                        Melebihi batas
                      </StatusBadge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Tips alokasi</CardTitle>
              <CardDescription>Panduan umum 50/30/20.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">50%</span>{" "}
                kebutuhan pokok (makan, transport, tagihan).
              </p>
              <p>
                <span className="font-medium text-foreground">30%</span>{" "}
                keinginan dan hiburan.
              </p>
              <p>
                <span className="font-medium text-foreground">20%</span>{" "}
                tabungan dan dana darurat.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog
        open={Boolean(editingBudget)}
        onOpenChange={(open) => {
          if (!open) setEditingBudget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-heading">Edit anggaran</DialogTitle>
            <DialogDescription>
              Perbarui kategori, periode, batas nominal, atau rentang tanggal
              anggaran.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={editForm.handleSubmit(onEditSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="edit-budget-category">Kategori pengeluaran</Label>
              <Select
                value={editCategoryId ?? ""}
                onValueChange={(val) =>
                  editForm.setValue("categoryId", val ?? "", {
                    shouldValidate: true,
                  })
                }
              >
                <SelectTrigger id="edit-budget-category" className="w-full">
                  <SelectValue placeholder="Semua Pengeluaran">
                    {editCategoryLabel}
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
              <Label htmlFor="edit-budget-period">Periode</Label>
              <Select
                value={editPeriod}
                onValueChange={(val) =>
                  editForm.setValue(
                    "period",
                    val as UpdateBudgetValues["period"],
                    { shouldValidate: true },
                  )
                }
              >
                <SelectTrigger id="edit-budget-period" className="w-full">
                  <SelectValue placeholder="Pilih periode">
                    {PERIOD_LABELS[editPeriod]}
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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-budget-amount">Batas nominal</Label>
              <Controller
                control={editForm.control}
                name="amount"
                render={({ field }) => (
                  <CurrencyInput
                    id="edit-budget-amount"
                    value={field.value}
                    onValueChange={(val) => field.onChange(val)}
                    aria-invalid={Boolean(editForm.formState.errors.amount)}
                  />
                )}
              />
              {editForm.formState.errors.amount && (
                <p className="text-xs text-expense">
                  {editForm.formState.errors.amount.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-budget-starts">Mulai tanggal</Label>
                <Input
                  id="edit-budget-starts"
                  type="date"
                  aria-invalid={Boolean(editForm.formState.errors.startsOn)}
                  {...editForm.register("startsOn")}
                />
                {editForm.formState.errors.startsOn && (
                  <p className="text-xs text-expense">
                    {editForm.formState.errors.startsOn.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-budget-ends">Selesai (opsional)</Label>
                <Input
                  id="edit-budget-ends"
                  type="date"
                  aria-invalid={Boolean(editForm.formState.errors.endsOn)}
                  {...editForm.register("endsOn")}
                />
                {editForm.formState.errors.endsOn && (
                  <p className="text-xs text-expense">
                    {editForm.formState.errors.endsOn.message}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingBudget(null)}
                disabled={isPending}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "MenyimpanÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦" : "Simpan perubahan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deletingBudget !== null}
        title="Hapus anggaran?"
        description="Anggaran yang dipilih akan dihapus permanen. Catatan transaksi Anda tidak ikut terhapus."
        confirmLabel="Hapus"
        pending={isPending}
        onConfirm={() => {
          if (deletingBudget) handleDelete(deletingBudget.id);
        }}
        onCancel={() => setDeletingBudget(null)}
      />
    </div>
  );
}

