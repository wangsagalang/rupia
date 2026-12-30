"use client";
import {
  callAction,
  showActionProblem,
  showActionSuccess,
} from "@/lib/call-action";
import { formatArchivable, formatDate } from "@/lib/format";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

import { computeBudgetSpent, expenseMatchesBudget } from "@/lib/budget-window";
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
  "id" | "amount" | "category_id" | "occurred_on"
>;

const PERIOD_LABELS: Record<BudgetRow["period"], string> = {
  weekly: "Mingguan",
  monthly: "Bulanan",
  yearly: "Tahunan",
};

function computeUniqueBudgetSpent(
  budgets: BudgetRow[],
  expenses: ExpenseTxRow[],
  today: string,
) {
  const seen = new Set<string>();
  let total = 0;

  for (const tx of expenses) {
    if (!budgets.some((budget) => expenseMatchesBudget(budget, tx, today))) {
      continue;
    }
    const key = tx.id ?? `${tx.occurred_on}-${tx.category_id}-${tx.amount}`;
    if (seen.has(key)) continue;
    seen.add(key);
    total += Number(tx.amount || 0);
  }

  return total;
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
  const [editNotice, setEditNotice] = useState<Notice | null>(null);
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
  const categoryLabel = (id: string | null | undefined) => {
    if (!id) return "Semua Pengeluaran";
    const category = categoryMap.get(id);
    return category ? formatArchivable(category) : "Kategori tidak ditemukan";
  };
  const selectedCategoryLabel = categoryLabel(selectedCategoryId);
  const editCategoryLabel = categoryLabel(editCategoryId);

  const activeCategories = categories.filter((cat) => !cat.is_archived);
  // Yang diarsipkan hanya ditawarkan bila memang dipakai anggaran ini.
  const editCategories = categories.filter(
    (cat) => !cat.is_archived || cat.id === editingBudget?.category_id,
  );

  const activeBudgets = budgets.filter((b) => b.is_active);
  const totalAllocated = activeBudgets.reduce(
    (sum, b) => sum + Number(b.amount || 0),
    0,
  );
  const totalSpent = computeUniqueBudgetSpent(
    activeBudgets,
    expenses,
    safeToday,
  );
  // Sisa total hanya bermakna untuk anggaran "Semua Pengeluaran"; anggaran
  // kategori tidak ditambahkan ke ruang total karena bisa tumpang tindih.
  const primaryBudget =
    activeBudgets.find((b) => !b.category_id && b.period === "monthly") ??
    activeBudgets.find((b) => !b.category_id) ??
    null;
  const primaryLimit = primaryBudget ? Number(primaryBudget.amount || 0) : 0;
  const primarySpent = primaryBudget
    ? computeBudgetSpent(primaryBudget, expenses, safeToday)
    : 0;
  const primaryRemaining = primaryBudget ? primaryLimit - primarySpent : null;
  const utilization =
    primaryLimit > 0
      ? Math.min(100, Math.round((primarySpent / primaryLimit) * 100))
      : 0;
  const overBudgets = activeBudgets.filter(
    (b) => computeBudgetSpent(b, expenses, safeToday) > Number(b.amount || 0),
  );

  const onSubmit = (values: CreateBudgetValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(() => createBudgetAction(values));
      if (!result) return;
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(setError, result.fieldErrors);
        return;
      }
      showActionSuccess(result.message);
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
    setEditNotice(null);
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
    setEditNotice(null);
    startTransition(async () => {
      const result = await callAction(() => updateBudgetAction(values));
      if (!result) return;
      if (!result.ok) {
        setEditNotice({ type: "error", text: result.error });
        applyFieldErrors(editForm.setError, result.fieldErrors);
        return;
      }
      setEditingBudget(null);
      showActionSuccess(result.message);
    });
  };

  const handleToggleActive = (budgetId: string, nextActive: boolean) => {
    startTransition(async () => {
      const result = await callAction(() =>
        toggleBudgetActiveAction(budgetId, nextActive),
      );
      if (!result) return;
      if (!result.ok) {
        showActionProblem(result.error);
        return;
      }
      showActionSuccess(result.message);
    });
  };

  const handleDelete = (budgetId: string) => {
    startTransition(async () => {
      const result = await callAction(() => deleteBudgetAction(budgetId));
      if (!result) return;
      setDeletingBudget(null);
      if (!result.ok) {
        showActionProblem(result.error);
        return;
      }
      showActionSuccess(result.message);
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total batas anggaran aktif</CardDescription>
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
            <CardDescription>
              {primaryBudget
                ? `Sisa anggaran total (${PERIOD_LABELS[primaryBudget.period]})`
                : "Sisa anggaran total"}
            </CardDescription>
            <CardTitle
              className={
                primaryBudget
                  ? "font-heading text-2xl"
                  : "text-base font-medium text-muted-foreground"
              }
            >
              {primaryRemaining !== null ? (
                <CurrencyDisplay
                  amount={primaryRemaining}
                  currency={defaultCurrency}
                  size="lg"
                  tone="auto"
                  signed
                />
              ) : (
                "Belum ada anggaran total"
              )}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <Card className="xl:sticky xl:top-20 xl:col-span-3">
          <CardHeader>
            <CardTitle className="font-heading">Buat anggaran</CardTitle>
            <CardDescription>
              Pasang batas untuk satu kategori atau semua pengeluaran.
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
                    {activeCategories.map((cat) => (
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

              <FormNotice notice={notice} />
              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? "Menyimpan…" : "Simpan anggaran"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle className="font-heading">Daftar anggaran</CardTitle>
            <CardDescription>
              Progresnya dihitung dari transaksi yang sudah kamu catat.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {budgets.length === 0 ? (
              <EmptyState
                icon={PiggyBank}
                title="Belum ada anggaran"
                description="Buat anggaran pertamamu, biar pengeluaran bulanan atau mingguan lebih terkontrol."
              />
            ) : (
              <ul className="divide-y">
                {budgets.map((budget) => {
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
                              {categoryLabel(budget.category_id)}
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
              <CardDescription>Pemakaian anggaran total.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {primaryBudget ? (
                <>
                  <StatusProgress
                    current={primarySpent}
                    target={primaryLimit}
                    label="Total pemakaian"
                    showBadge={false}
                  />
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {utilization}% terpakai
                    </span>
                    <CurrencyDisplay
                      amount={Math.max(0, primaryRemaining ?? 0)}
                      currency={defaultCurrency}
                      size="sm"
                      tone="income"
                    />
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Buat anggaran &quot;Semua Pengeluaran&quot; untuk melihat sisa
                  total.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Perlu perhatian</CardTitle>
              <CardDescription>
                Anggaran yang sudah lewat batas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {overBudgets.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Masih aman, semua di bawah batas.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {overBudgets.map((b) => (
                    <li
                      key={b.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="font-medium">
                        {categoryLabel(b.category_id)}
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
                  {editCategories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {formatArchivable(cat)}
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

            <FormNotice notice={editNotice} />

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
                {isPending ? "Menyimpan…" : "Simpan perubahan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deletingBudget !== null}
        title="Hapus anggaran?"
        description="Anggaran ini akan dihapus permanen. Transaksimu tidak ikut terhapus."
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
