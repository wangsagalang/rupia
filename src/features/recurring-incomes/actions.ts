"use server";

import { shiftDateKey } from "@/lib/analytics/daily";
import {
  failure,
  success,
  type ActionFailure,
  type ActionResult,
} from "@/lib/action-result";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { revalidateFinanceRoutes } from "@/lib/revalidate-finance";
import { getAuthenticatedClient } from "@/lib/supabase/auth";
import {
  recurringIncomeSchema,
  type RecurringIncomeValues,
} from "@/lib/validations/recurring-incomes";

export type ProcessResult =
  ActionFailure | { ok: true; message: string; created: number };

export async function upsertRecurringIncomeAction(
  rawInput: RecurringIncomeValues,
): Promise<ActionResult> {
  const parsed = recurringIncomeSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Cek lagi jadwal pemasukanmu.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  const d = parsed.data;

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) return failure("Sesimu sudah habis. Masuk lagi, ya.");

  const { data: account } = await supabase
    .from("accounts")
    .select("id")
    .eq("id", d.accountId)
    .eq("user_id", userId)
    .eq("is_archived", false)
    .maybeSingle();
  if (!account) {
    return failure("Rekening tujuan tidak valid atau sudah diarsipkan.", {
      fieldErrors: { accountId: ["Pilih rekening aktif"] },
    });
  }

  if (d.savingGoalId) {
    const { data: goal } = await supabase
      .from("saving_goals")
      .select("id")
      .eq("id", d.savingGoalId)
      .eq("user_id", userId)
      .eq("status", "active")
      .maybeSingle();
    if (!goal) {
      return failure("Target tabungan tidak ditemukan atau tidak aktif.", {
        fieldErrors: { savingGoalId: ["Pilih target tabungan aktif"] },
      });
    }
  }

  const isDaily = d.frequency === "daily";
  const payload = {
    account_id: d.accountId,
    category_id: d.categoryId ? d.categoryId : null,
    saving_goal_id: d.savingGoalId ? d.savingGoalId : null,
    title: d.title,
    amount: d.amount,
    note: d.note ? d.note : null,
    frequency: d.frequency,
    active_days: isDaily
      ? Array.from(new Set(d.activeDays)).sort((a, b) => a - b)
      : [1, 2, 3, 4, 5],
    day_of_month: isDaily || d.useLastDayOfMonth ? null : d.dayOfMonth,
    use_last_day_of_month: !isDaily && d.useLastDayOfMonth,
  };

  const { data: saved, error } = d.id
    ? await supabase
        .from("recurring_incomes")
        .update(payload)
        .eq("id", d.id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle()
    : await supabase
        .from("recurring_incomes")
        .insert({ ...payload, user_id: userId })
        .select("id")
        .maybeSingle();

  if (d.id && !saved && !error) {
    return failure("Jadwal tidak ditemukan atau sudah dihapus.");
  }

  if (error) {
    console.error(
      "[recurring-incomes] gagal menyimpan jadwal:",
      error.code ?? error.message,
    );
    if (error.code === "23514") {
      return failure("Kategori harus berjenis pemasukan.", {
        fieldErrors: { categoryId: ["Pilih kategori pemasukan"] },
      });
    }
    return failure("Jadwal gagal disimpan. Coba lagi.");
  }

  revalidateFinanceRoutes();
  return success(
    d.id ? "Jadwal pemasukan diperbarui." : "Jadwal pemasukan ditambahkan.",
  );
}

export async function toggleRecurringIncomeAction(
  id: string,
  nextActive: boolean,
): Promise<ActionResult> {
  if (!id || typeof id !== "string") return failure("ID jadwal tidak valid.");

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) return failure("Sesimu sudah habis. Masuk lagi, ya.");

  const patch: { is_active: boolean; last_generated_on?: string } = {
    is_active: nextActive,
  };

  if (nextActive) {
    // Saat diaktifkan kembali, jangan mengejar hari-hari selama dijeda.
    const { data: profile } = await supabase
      .from("profiles")
      .select("timezone")
      .eq("id", userId)
      .maybeSingle();
    const todayKey = toDateKey(
      new Date(),
      profile?.timezone ?? DEFAULT_TIMEZONE,
    );
    if (todayKey) {
      patch.last_generated_on = shiftDateKey(todayKey, -1);
    }
  }

  const { data: updated, error } = await supabase
    .from("recurring_incomes")
    .update(patch)
    .eq("id", id)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!updated && !error) {
    return failure("Jadwal tidak ditemukan atau sudah dihapus.");
  }

  if (error) {
    console.error(
      "[recurring-incomes] gagal mengubah status:",
      error.code ?? error.message,
    );
    return failure("Gagal memperbarui status jadwal.");
  }

  revalidateFinanceRoutes();
  return success(nextActive ? "Jadwal diaktifkan." : "Jadwal dijeda.");
}

export async function skipTodayRecurringIncomeAction(
  id: string,
): Promise<ActionResult> {
  if (!id || typeof id !== "string") return failure("ID jadwal tidak valid.");

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) return failure("Sesimu sudah habis. Masuk lagi, ya.");

  const { data, error } = await supabase.rpc("skip_recurring_income_today", {
    p_id: id,
  });

  if (error || !data) {
    console.error(
      "[recurring-incomes] gagal melewati hari ini:",
      error?.code ?? error?.message ?? "tidak ditemukan",
    );
    return failure("Gagal melewati jadwal hari ini.");
  }

  revalidateFinanceRoutes();
  return success("Jadwal hari ini dilewati.");
}

export async function processDueRecurringIncomesAction(): Promise<ProcessResult> {
  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) return failure("Sesimu sudah habis. Masuk lagi, ya.");

  const { data, error } = await supabase.rpc("process_due_recurring_incomes");
  if (error) {
    console.error(
      "[recurring-incomes] gagal memproses jadwal:",
      error.code ?? error.message,
    );
    return failure("Gagal memproses pemasukan otomatis.");
  }

  const created = typeof data === "number" ? data : 0;
  if (created > 0) revalidateFinanceRoutes();
  return {
    ok: true,
    message: created > 0 ? `${created} pemasukan otomatis dicatat.` : "",
    created,
  };
}

export async function deleteRecurringIncomeAction(
  id: string,
): Promise<ActionResult> {
  if (!id || typeof id !== "string") return failure("ID jadwal tidak valid.");

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) return failure("Sesimu sudah habis. Masuk lagi, ya.");

  const { data: deleted, error } = await supabase
    .from("recurring_incomes")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!deleted && !error) {
    return failure("Jadwal tidak ditemukan atau sudah dihapus.");
  }

  if (error) {
    console.error(
      "[recurring-incomes] gagal menghapus jadwal:",
      error.code ?? error.message,
    );
    return failure("Gagal menghapus jadwal.");
  }

  revalidateFinanceRoutes();
  return success("Jadwal dihapus. Transaksi yang sudah tercatat tetap ada.");
}
