"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarClock,
  Pause,
  Pencil,
  Play,
  SkipForward,
  Trash2,
} from "lucide-react";
import { useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { CurrencyInput } from "@/components/shared/currency-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormNotice, type Notice } from "@/features/auth/components/auth-ui";
import {
  deleteRecurringIncomeAction,
  skipTodayRecurringIncomeAction,
  toggleRecurringIncomeAction,
  upsertRecurringIncomeAction,
} from "@/features/recurring-incomes/actions";
import type { ActionResult } from "@/lib/action-result";
import { callAction } from "@/lib/call-action";
import { applyFieldErrors } from "@/lib/forms";
import { describeSchedule, isScheduleDueOn, WEEKDAYS } from "@/lib/recurring";
import {
  recurringIncomeSchema,
  type RecurringIncomeValues,
} from "@/lib/validations/recurring-incomes";
import type { Tables } from "@/types/db";

type ScheduleRow = Tables<"recurring_incomes">;
type AccountOption = Pick<Tables<"accounts">, "id" | "name" | "currency">;
type GoalOption = Pick<Tables<"saving_goals">, "id" | "name">;
type CategoryOption = Pick<Tables<"categories">, "id" | "name">;

interface Props {
  schedules: ScheduleRow[];
  accounts: AccountOption[];
  goals: GoalOption[];
  categories: CategoryOption[];
  todayKey: string;
  defaultCurrency: string;
}

const FREQUENCY_LABELS = {
  daily: "Harian (pilih hari)",
  monthly: "Bulanan (tanggal / akhir bulan)",
} as const;

function emptyValues(accounts: AccountOption[]): RecurringIncomeValues {
  return {
    title: "Uang Saku Sekolah",
    amount: 25000,
    accountId: accounts[0]?.id ?? "",
    categoryId: "",
    savingGoalId: "",
    note: "",
    frequency: "daily",
    activeDays: [1, 2, 3, 4, 5],
    dayOfMonth: 1,
    useLastDayOfMonth: false,
  };
}

function statusOf(s: ScheduleRow, todayKey: string) {
  if (!s.is_active) return { label: "Dijeda", due: false, processed: false };
  const due = isScheduleDueOn(s, todayKey);
  if (!due)
    return { label: "Bukan jadwal hari ini", due: false, processed: false };
  const processed = s.last_generated_on === todayKey;
  return {
    label: processed ? "Sudah diproses hari ini" : "Jatuh tempo hari ini",
    due,
    processed,
  };
}

export function RecurringIncomesManager({
  schedules,
  accounts,
  goals,
  categories,
  todayKey,
  defaultCurrency,
}: Props) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [scheduleToDelete, setScheduleToDelete] = useState<ScheduleRow | null>(
    null,
  );

  const form = useForm<RecurringIncomeValues>({
    resolver: zodResolver(recurringIncomeSchema),
    defaultValues: emptyValues(accounts),
  });
  const { errors } = form.formState;

  const frequency = useWatch({ control: form.control, name: "frequency" });
  const activeDays = useWatch({ control: form.control, name: "activeDays" });
  const accountId = useWatch({ control: form.control, name: "accountId" });
  const goalId = useWatch({ control: form.control, name: "savingGoalId" });
  const categoryId = useWatch({ control: form.control, name: "categoryId" });
  const dayOfMonth = useWatch({ control: form.control, name: "dayOfMonth" });
  const useLast = useWatch({
    control: form.control,
    name: "useLastDayOfMonth",
  });

  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  const resetForm = () => {
    setEditingId(null);
    form.reset(emptyValues(accounts));
  };

  const onSubmit = (values: RecurringIncomeValues) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(
        () =>
          upsertRecurringIncomeAction({
            ...values,
            id: editingId ?? undefined,
          }),
        { mayDuplicate: !editingId },
      );
      if (!result) return;
      if (!result.ok) {
        setNotice({ type: "error", text: result.error });
        applyFieldErrors(form.setError, result.fieldErrors);
        return;
      }
      setNotice({ type: "success", text: result.message });
      resetForm();
    });
  };

  const run = (fn: () => Promise<ActionResult>) => {
    setNotice(null);
    startTransition(async () => {
      const result = await callAction(fn);
      if (!result) return;
      setNotice(
        result.ok
          ? { type: "success", text: result.message }
          : { type: "error", text: result.error },
      );
    });
  };

  const startEdit = (s: ScheduleRow) => {
    setNotice(null);
    setEditingId(s.id);
    form.reset({
      title: s.title,
      amount: Number(s.amount),
      accountId: s.account_id,
      categoryId: s.category_id ?? "",
      savingGoalId: s.saving_goal_id ?? "",
      note: s.note ?? "",
      frequency: s.frequency === "monthly" ? "monthly" : "daily",
      activeDays: s.active_days,
      dayOfMonth: s.day_of_month ?? 1,
      useLastDayOfMonth: s.use_last_day_of_month,
    });
  };

  const toggleDay = (day: number) => {
    const next = activeDays.includes(day)
      ? activeDays.filter((d) => d !== day)
      : [...activeDays, day].sort((a, b) => a - b);
    form.setValue("activeDays", next, { shouldValidate: true });
  };

  const accountLabel = accountMap.get(accountId)
    ? `${accountMap.get(accountId)!.name} (${accountMap.get(accountId)!.currency})`
    : undefined;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="border-primary/20 shadow-[var(--shadow-float)] lg:col-span-1">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-heading">
            <span
              aria-hidden
              className="size-2 rounded-full bg-primary shadow-[0_0_12px_var(--ring)]"
            />
            {editingId ? "Edit pemasukan otomatis" : "Pemasukan otomatis"}
          </CardTitle>
          <CardDescription>
            Uang saku masuk sendiri sesuai jadwal, jadi tidak perlu dicatat tiap
            hari.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <FormNotice notice={notice} />

            <div className="space-y-1.5">
              <Label htmlFor="ri-title">Judul</Label>
              <Input
                id="ri-title"
                type="text"
                aria-invalid={Boolean(errors.title)}
                {...form.register("title")}
              />
              {errors.title && (
                <p className="text-xs text-expense">{errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ri-amount">Nominal tiap pemasukan</Label>
              <Controller
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <CurrencyInput
                    id="ri-amount"
                    value={field.value}
                    onValueChange={field.onChange}
                    aria-invalid={Boolean(errors.amount)}
                  />
                )}
              />
              {errors.amount && (
                <p className="text-xs text-expense">{errors.amount.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ri-frequency">Jenis jadwal</Label>
              <Select
                value={frequency}
                onValueChange={(v) =>
                  form.setValue(
                    "frequency",
                    v as RecurringIncomeValues["frequency"],
                    {
                      shouldValidate: true,
                    },
                  )
                }
              >
                <SelectTrigger id="ri-frequency" className="w-full">
                  <SelectValue placeholder="Pilih jenis jadwal">
                    {FREQUENCY_LABELS[frequency]}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(FREQUENCY_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {frequency === "daily" ? (
              <div className="space-y-1.5">
                <Label>Hari aktif</Label>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((d) => (
                    <Button
                      key={d.value}
                      type="button"
                      size="sm"
                      variant={
                        activeDays.includes(d.value) ? "default" : "outline"
                      }
                      aria-pressed={activeDays.includes(d.value)}
                      title={d.label}
                      onClick={() => toggleDay(d.value)}
                    >
                      {d.short}
                    </Button>
                  ))}
                </div>
                {errors.activeDays && (
                  <p className="text-xs text-expense">
                    {errors.activeDays.message}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="ri-dom">Tanggal setiap bulan</Label>
                <Select
                  value={String(dayOfMonth)}
                  onValueChange={(v) =>
                    form.setValue("dayOfMonth", Number(v ?? 1), {
                      shouldValidate: true,
                    })
                  }
                  disabled={useLast}
                >
                  <SelectTrigger id="ri-dom" className="w-full">
                    <SelectValue placeholder="Pilih tanggal">
                      {String(dayOfMonth)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={useLast}
                    onChange={(e) =>
                      form.setValue("useLastDayOfMonth", e.target.checked)
                    }
                  />
                  Gunakan hari terakhir setiap bulan
                </label>
                <p className="text-xs text-muted-foreground">
                  Kalau tanggal 29–31 tidak ada, dipakai hari terakhir bulan
                  itu.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="ri-account">Rekening tujuan</Label>
              <Select
                value={accountId}
                onValueChange={(v) =>
                  form.setValue("accountId", v ?? "", { shouldValidate: true })
                }
              >
                <SelectTrigger id="ri-account" className="w-full">
                  <SelectValue placeholder="Pilih rekening">
                    {accountLabel}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.accountId && (
                <p className="text-xs text-expense">
                  {errors.accountId.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ri-category">Kategori (opsional)</Label>
              <Select
                value={categoryId || "none"}
                onValueChange={(v) =>
                  form.setValue("categoryId", !v || v === "none" ? "" : v)
                }
              >
                <SelectTrigger id="ri-category" className="w-full">
                  <SelectValue placeholder="Tanpa kategori">
                    {categoryId
                      ? categories.find((c) => c.id === categoryId)?.name
                      : "Tanpa kategori"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tanpa kategori</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ri-goal">Ditabung ke target (opsional)</Label>
              <Select
                value={goalId || "none"}
                onValueChange={(v) =>
                  form.setValue("savingGoalId", !v || v === "none" ? "" : v)
                }
              >
                <SelectTrigger id="ri-goal" className="w-full">
                  <SelectValue placeholder="Tidak ditabung">
                    {goalId
                      ? goals.find((g) => g.id === goalId)?.name
                      : "Tidak ditabung"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tidak ditabung</SelectItem>
                  {goals.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.savingGoalId && (
                <p className="text-xs text-expense">
                  {errors.savingGoalId.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ri-note">Catatan (opsional)</Label>
              <Input
                id="ri-note"
                type="text"
                aria-invalid={Boolean(errors.note)}
                {...form.register("note")}
              />
              {errors.note && (
                <p className="text-xs text-expense">{errors.note.message}</p>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                type="submit"
                className="flex-1"
                disabled={isPending || accounts.length === 0}
              >
                {isPending
                  ? "Menyimpan…"
                  : editingId
                    ? "Simpan perubahan"
                    : "Simpan jadwal"}
              </Button>
              {editingId ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={resetForm}
                >
                  Batal
                </Button>
              ) : null}
            </div>
            {accounts.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Buat rekening aktif dulu di menu Rekening.
              </p>
            ) : null}
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-heading">
            <span
              aria-hidden
              className="size-2 rounded-full bg-primary shadow-[0_0_12px_var(--ring)]"
            />
            Jadwal pemasukan
          </CardTitle>
          <CardDescription>
            Diproses saat kamu membuka Ringkasan atau Transaksi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {schedules.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="Belum ada jadwal"
              description="Contoh: Rp 25.000 tiap Senin–Jumat buat uang saku sekolah."
            />
          ) : (
            <ul className="space-y-2.5">
              {schedules.map((s) => {
                const status = statusOf(s, todayKey);
                const acc = accountMap.get(s.account_id);
                return (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/60 bg-muted/25 px-4 py-3.5 transition-colors hover:border-border hover:bg-muted/40"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{s.title}</span>
                        <StatusBadge variant="neutral">
                          {s.frequency === "monthly" ? "Bulanan" : "Harian"}
                        </StatusBadge>
                        <StatusBadge variant={status.due ? "sage" : "neutral"}>
                          {status.label}
                        </StatusBadge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {describeSchedule(s)} ·{" "}
                        {acc?.name ?? "Rekening diarsipkan"}
                        {s.saving_goal_id ? " · Ditabung" : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <CurrencyDisplay
                        amount={Number(s.amount)}
                        currency={acc?.currency ?? defaultCurrency}
                        tone="income"
                        signed
                      />
                      {status.due ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            run(() => skipTodayRecurringIncomeAction(s.id))
                          }
                        >
                          <SkipForward className="size-4" />
                          {status.processed
                            ? "Batalkan hari ini"
                            : "Lewati hari ini"}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        aria-label="Edit jadwal"
                        onClick={() => startEdit(s)}
                      >
                        <Pencil className="size-4 text-muted-foreground" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        aria-label={
                          s.is_active ? "Jeda jadwal" : "Aktifkan jadwal"
                        }
                        onClick={() =>
                          run(() =>
                            toggleRecurringIncomeAction(s.id, !s.is_active),
                          )
                        }
                      >
                        {s.is_active ? (
                          <Pause className="size-4 text-muted-foreground" />
                        ) : (
                          <Play className="size-4 text-muted-foreground" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        aria-label="Hapus jadwal"
                        onClick={() => setScheduleToDelete(s)}
                      >
                        <Trash2 className="size-4 text-muted-foreground" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(scheduleToDelete)}
        title="Hapus jadwal pemasukan rutin?"
        description={
          scheduleToDelete
            ? `Jadwal "${scheduleToDelete.title}" akan dihapus permanen dan tidak lagi muncul di daftar pemasukan rutin.`
            : "Jadwal pemasukan rutin ini akan dihapus permanen."
        }
        confirmLabel="Hapus jadwal"
        pending={isPending}
        onCancel={() => {
          if (!isPending) setScheduleToDelete(null);
        }}
        onConfirm={() => {
          if (!scheduleToDelete) return;
          const targetId = scheduleToDelete.id;
          setScheduleToDelete(null);
          run(() => deleteRecurringIncomeAction(targetId));
        }}
      />
    </div>
  );
}
