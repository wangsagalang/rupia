"use client";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

import { ALREADY_SAVED_CODE } from "@/lib/action-result";
import {
  callAction,
  showActionProblem,
  showActionSuccess,
} from "@/lib/call-action";
import { getTodayKey } from "@/lib/date-utils";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Target,
  Trash2,
} from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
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
  addGoalContributionAction,
  createSavingGoalAction,
  deleteSavingGoalAction,
  updateSavingGoalStatusAction,
} from "@/features/saving-goals/actions";
import { applyFieldErrors } from "@/lib/forms";
import {
  addGoalContributionSchema,
  createSavingGoalSchema,
  type AddGoalContributionValues,
  type CreateSavingGoalValues,
} from "@/lib/validations/saving-goals";
import type { Tables } from "@/types/db";

type SavingGoalRow = Tables<"saving_goals">;
type ContributionRow = Pick<
  Tables<"goal_contributions">,
  "amount" | "contributed_on" | "goal_id" | "id" | "note"
>;

const STATUS_LABELS: Record<SavingGoalRow["status"], string> = {
  active: "Aktif",
  completed: "Tercapai",
  paused: "Dijeda",
  cancelled: "Dibatalkan",
};

interface SavingGoalsClientProps {
  goals: SavingGoalRow[];
  contributions: ContributionRow[];
  defaultCurrency: string;
  today: string;
}

export function SavingGoalsClient({
  goals,
  contributions,
  defaultCurrency,
  today,
}: SavingGoalsClientProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [contribNotice, setContribNotice] = useState<Notice | null>(null);
  const [contribRequestId, setContribRequestId] = useState(() =>
    crypto.randomUUID(),
  );
  const [deletingGoal, setDeletingGoal] = useState<SavingGoalRow | null>(null);
  const [isPending, startTransition] = useTransition();

  const todayIso = today || getTodayKey();
  const openGoals = goals.filter((g) => g.status !== "cancelled");
  const activeGoals = goals.filter((g) => g.status === "active");
  const firstActiveGoalId = activeGoals[0]?.id ?? "";

  const goalForm = useForm<CreateSavingGoalValues>({
    resolver: zodResolver(
      createSavingGoalSchema,
    ) as Resolver<CreateSavingGoalValues>,
    defaultValues: {
      name: "",
      targetAmount: "" as unknown as number,
      targetDate: "",
      note: "",
    },
  });

  const contribForm = useForm<AddGoalContributionValues>({
    resolver: zodResolver(
      addGoalContributionSchema,
    ) as Resolver<AddGoalContributionValues>,
    defaultValues: {
      goalId: firstActiveGoalId,
      amount: "" as unknown as number,
      contributedOn: todayIso,
      note: "",
    },
  });

  useEffect(() => {
    const current = contribForm.getValues("goalId");
    if (!goals.some((g) => g.id === current && g.status === "active")) {
      contribForm.setValue("goalId", firstActiveGoalId);
    }
  }, [goals, firstActiveGoalId, contribForm]);

  const selectedGoalId = useWatch({
    control: contribForm.control,
    name: "goalId",
  });

  const goalMap = new Map(goals.map((g) => [g.id, g]));
  const selectedGoalLabel = selectedGoalId
    ? goalMap.get(selectedGoalId)?.name
    : undefined;

  const savedByGoal = new Map<string, number>();
  for (const c of contributions) {
    savedByGoal.set(
      c.goal_id,
      (savedByGoal.get(c.goal_id) ?? 0) + Number(c.amount || 0),
    );
  }

  const totalTarget = openGoals.reduce(
    (sum, g) => sum + Number(g.target_amount || 0),
    0,
  );
  const totalSaved = openGoals.reduce(
    (sum, g) => sum + (savedByGoal.get(g.id) ?? 0),
    0,
  );
  const remaining = Math.max(0, totalTarget - totalSaved);
  const activeMonths = new Set(
    contributions.map((c) => c.contributed_on.slice(0, 7)),
  ).size;
  const avgPerMonth = activeMonths > 0 ? totalSaved / activeMonths : 0;
  const estimatedMonths =
    avgPerMonth > 0 && remaining > 0
      ? Math.ceil(remaining / avgPerMonth)
      : null;
  const recentContributions = contributions.slice(0, 6);

  const onCreateGoal = (values: CreateSavingGoalValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(() => createSavingGoalAction(values), {
        mayDuplicate: true,
      });
      if (!result) return;
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(goalForm.setError, result.fieldErrors);
        return;
      }
      showActionSuccess(result.message);
      goalForm.reset({
        name: "",
        targetAmount: "" as unknown as number,
        targetDate: "",
        note: "",
      });
    });
  };

  const onAddContribution = (values: AddGoalContributionValues) => {
    setContribNotice(null);
    startTransition(async () => {
      const result = await callAction(() =>
        addGoalContributionAction({
          ...values,
          clientRequestId: contribRequestId,
        }),
      );
      if (!result) return;
      if (!result.ok) {
        if (result.code === ALREADY_SAVED_CODE) {
          setContribRequestId(crypto.randomUUID());
          showActionProblem("Isian ini belum disimpan", result.error);
          return;
        }
        setContribNotice({ type: "error", text: result.error });
        applyFieldErrors(contribForm.setError, result.fieldErrors);
        return;
      }
      showActionSuccess(result.message);
      setContribRequestId(crypto.randomUUID());
      contribForm.reset({
        goalId: values.goalId,
        amount: "" as unknown as number,
        contributedOn: values.contributedOn,
        note: "",
      });
    });
  };

  const handleStatusChange = (
    goalId: string,
    nextStatus: "active" | "paused" | "completed",
  ) => {
    startTransition(async () => {
      const result = await callAction(() =>
        updateSavingGoalStatusAction(goalId, nextStatus),
      );
      if (!result) return;
      if (!result.ok) {
        showActionProblem(result.error);
        return;
      }
      showActionSuccess(result.message);
    });
  };

  const handleDelete = (goalId: string) => {
    startTransition(async () => {
      const result = await callAction(() => deleteSavingGoalAction(goalId));
      if (!result) return;
      setDeletingGoal(null);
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
            <CardDescription>Total target tabungan</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalTarget}
                currency={defaultCurrency}
                size="lg"
                tone="neutral"
              />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Terkumpul sejauh ini</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalSaved}
                currency={defaultCurrency}
                size="lg"
                tone="income"
              />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sisa menuju target</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={Math.max(0, totalTarget - totalSaved)}
                currency={defaultCurrency}
                size="lg"
                tone="neutral"
              />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Buat target baru</CardTitle>
              <CardDescription>
                Kumpulkan dana darurat, buat beli gadget, atau target lain.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={goalForm.handleSubmit(onCreateGoal)}
                className="space-y-4"
                noValidate
              >
                <div className="space-y-1.5">
                  <Label htmlFor="goalName">Nama target</Label>
                  <Input
                    id="goalName"
                    type="text"
                    placeholder="Contoh: Dana Darurat atau Laptop"
                    aria-invalid={Boolean(goalForm.formState.errors.name)}
                    {...goalForm.register("name")}
                  />
                  {goalForm.formState.errors.name && (
                    <p className="text-xs text-expense">
                      {goalForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="targetAmount">Target nominal</Label>
                  <Controller
                    control={goalForm.control}
                    name="targetAmount"
                    render={({ field }) => (
                      <CurrencyInput
                        id="targetAmount"
                        value={field.value}
                        onValueChange={(val) => field.onChange(val)}
                        aria-invalid={Boolean(
                          goalForm.formState.errors.targetAmount,
                        )}
                      />
                    )}
                  />
                  {goalForm.formState.errors.targetAmount && (
                    <p className="text-xs text-expense">
                      {goalForm.formState.errors.targetAmount.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="targetDate">Target tanggal (opsional)</Label>
                  <Input
                    id="targetDate"
                    type="date"
                    aria-invalid={Boolean(goalForm.formState.errors.targetDate)}
                    {...goalForm.register("targetDate")}
                  />
                  {goalForm.formState.errors.targetDate && (
                    <p className="text-xs text-expense">
                      {goalForm.formState.errors.targetDate.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="goalNote">Catatan (opsional)</Label>
                  <Input
                    id="goalNote"
                    type="text"
                    placeholder="Catatan singkat tujuan"
                    aria-invalid={Boolean(goalForm.formState.errors.note)}
                    {...goalForm.register("note")}
                  />
                  {goalForm.formState.errors.note && (
                    <p className="text-xs text-expense">
                      {goalForm.formState.errors.note.message}
                    </p>
                  )}
                </div>

                <FormNotice notice={notice} />
                <Button type="submit" className="w-full" disabled={isPending}>
                  {isPending ? "Menyimpan…" : "Simpan target"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {activeGoals.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="font-heading">Catat setoran</CardTitle>
                <CardDescription>
                  Tambah setoran ke salah satu target aktifmu.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={contribForm.handleSubmit(onAddContribution)}
                  className="space-y-4"
                  noValidate
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="contribGoalId">Pilih target</Label>
                    <Select
                      value={selectedGoalId}
                      onValueChange={(val) =>
                        contribForm.setValue("goalId", val ?? "", {
                          shouldValidate: true,
                        })
                      }
                    >
                      <SelectTrigger id="contribGoalId" className="w-full">
                        <SelectValue placeholder="Pilih target tabungan">
                          {selectedGoalLabel}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {activeGoals.map((g) => (
                          <SelectItem key={g.id} value={g.id}>
                            {g.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {contribForm.formState.errors.goalId && (
                      <p className="text-xs text-expense">
                        {contribForm.formState.errors.goalId.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="contribAmount">Nominal setoran</Label>
                    <Controller
                      control={contribForm.control}
                      name="amount"
                      render={({ field }) => (
                        <CurrencyInput
                          id="contribAmount"
                          value={field.value}
                          onValueChange={(val) => field.onChange(val)}
                          aria-invalid={Boolean(
                            contribForm.formState.errors.amount,
                          )}
                        />
                      )}
                    />
                    {contribForm.formState.errors.amount && (
                      <p className="text-xs text-expense">
                        {contribForm.formState.errors.amount.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="contribDate">Tanggal setoran</Label>
                    <Input
                      id="contribDate"
                      type="date"
                      aria-invalid={Boolean(
                        contribForm.formState.errors.contributedOn,
                      )}
                      {...contribForm.register("contributedOn")}
                    />
                    {contribForm.formState.errors.contributedOn && (
                      <p className="text-xs text-expense">
                        {contribForm.formState.errors.contributedOn.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="contribNote">Catatan (opsional)</Label>
                    <Input
                      id="contribNote"
                      type="text"
                      placeholder="Contoh: Sisihan uang mingguan"
                      aria-invalid={Boolean(contribForm.formState.errors.note)}
                      {...contribForm.register("note")}
                    />
                  </div>

                  <FormNotice notice={contribNotice} />
                  <Button
                    type="submit"
                    variant="secondary"
                    className="w-full"
                    disabled={isPending}
                  >
                    {isPending ? "Mencatat…" : "Tambah setoran"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle className="font-heading">
              Daftar target tabungan
            </CardTitle>
            <CardDescription>
              Progres tiap target bisa dilihat langsung di sini.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {goals.length === 0 ? (
              <EmptyState
                icon={Target}
                title="Belum ada target tabungan"
                description="Buat target pertamamu lewat formulir di samping."
              />
            ) : (
              <ul className="divide-y">
                {goals.map((goal) => {
                  const target = Number(goal.target_amount || 0);
                  const saved = savedByGoal.get(goal.id) ?? 0;
                  const pct =
                    target > 0
                      ? Math.min(100, Math.round((saved / target) * 100))
                      : 0;

                  return (
                    <li
                      key={goal.id}
                      className="space-y-3 py-4 first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{goal.name}</span>
                            <StatusBadge
                              variant={
                                goal.status === "completed"
                                  ? "income"
                                  : "neutral"
                              }
                            >
                              {STATUS_LABELS[goal.status]}
                            </StatusBadge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {goal.note || "Target tabungan pribadi"}
                            {goal.target_date
                              ? ` · Target ${goal.target_date}`
                              : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          {goal.status !== "completed" && saved >= target ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={isPending}
                              onClick={() =>
                                handleStatusChange(goal.id, "completed")
                              }
                              aria-label="Tandai tercapai"
                            >
                              <CheckCircle2 className="size-4 text-muted-foreground" />
                            </Button>
                          ) : null}
                          {goal.status === "active" ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={isPending}
                              onClick={() =>
                                handleStatusChange(goal.id, "paused")
                              }
                              aria-label="Jeda target"
                            >
                              <PauseCircle className="size-4 text-muted-foreground" />
                            </Button>
                          ) : goal.status === "paused" ||
                            goal.status === "completed" ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={isPending}
                              onClick={() =>
                                handleStatusChange(goal.id, "active")
                              }
                              aria-label="Aktifkan kembali target"
                            >
                              <PlayCircle className="size-4 text-muted-foreground" />
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() => setDeletingGoal(goal)}
                            aria-label="Hapus target"
                          >
                            <Trash2 className="size-4 text-muted-foreground" />
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <StatusProgress
                          current={saved}
                          target={target}
                          label="Progres tabungan"
                          showBadge={false}
                          mode="goal"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>
                            Terkumpul{" "}
                            <CurrencyDisplay
                              amount={saved}
                              currency={defaultCurrency}
                              size="sm"
                              tone="income"
                            />{" "}
                            dari{" "}
                            <CurrencyDisplay
                              amount={target}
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
              <CardTitle className="font-heading">Estimasi tercapai</CardTitle>
              <CardDescription>
                Dari rata-rata setoran per bulan.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Rata-rata/bulan</span>
                <CurrencyDisplay
                  amount={avgPerMonth}
                  currency={defaultCurrency}
                  size="sm"
                  tone="income"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  Sisa menuju target
                </span>
                <CurrencyDisplay
                  amount={remaining}
                  currency={defaultCurrency}
                  size="sm"
                  tone="neutral"
                />
              </div>
              <p className="font-medium">
                {goals.length === 0
                  ? "Buat target dulu untuk melihat estimasi."
                  : openGoals.length === 0
                    ? "Tidak ada target yang sedang berjalan."
                    : remaining === 0
                      ? "Semua target aktif sudah tercapai."
                      : estimatedMonths
                        ? `Perkiraan tercapai dalam ${estimatedMonths} bulan.`
                        : "Catat setoran untuk melihat estimasi."}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading">Riwayat setoran</CardTitle>
              <CardDescription>
                Setoran paling baru dari semua target.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {recentContributions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada setoran tercatat.
                </p>
              ) : (
                <ul className="divide-y">
                  {recentContributions.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium">
                          {goalMap.get(c.goal_id)?.name ?? "Target"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {c.contributed_on}
                          {c.note ? ` · ${c.note}` : ""}
                        </p>
                      </div>
                      <CurrencyDisplay
                        amount={Number(c.amount || 0)}
                        currency={defaultCurrency}
                        size="sm"
                        tone="income"
                        signed
                      />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      <ConfirmDialog
        open={deletingGoal !== null}
        title="Hapus target tabungan?"
        description="Target ini akan dihapus permanen, termasuk semua setorannya."
        confirmLabel="Hapus target"
        pending={isPending}
        onConfirm={() => {
          if (deletingGoal) handleDelete(deletingGoal.id);
        }}
        onCancel={() => setDeletingGoal(null)}
      />
    </div>
  );
}
