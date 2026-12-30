"use server";

import {
  ALREADY_SAVED_CODE,
  failure,
  sessionExpired,
  success,
  type ActionResult,
} from "@/lib/action-result";
import { isSameContribution } from "@/features/saving-goals/same-contribution";
import { formatCurrency, formatDate } from "@/lib/format";
import { revalidateFinanceRoutes } from "@/lib/revalidate-finance";
import { getAuthenticatedClient } from "@/lib/supabase/auth";
import { fetchAllRows } from "@/lib/supabase/paginate";
import {
  addGoalContributionActionSchema,
  createSavingGoalSchema,
  type AddGoalContributionActionValues,
  type CreateSavingGoalValues,
} from "@/lib/validations/saving-goals";
import type { Tables } from "@/types/db";

type GoalStatus = Tables<"saving_goals">["status"];

export async function createSavingGoalAction(
  rawInput: CreateSavingGoalValues,
): Promise<ActionResult> {
  const parsed = createSavingGoalSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Cek lagi detail target tabungannya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return sessionExpired();
  }

  const { error: insertError } = await supabase.from("saving_goals").insert({
    user_id: userId,
    name: parsed.data.name,
    target_amount: parsed.data.targetAmount,
    target_date: parsed.data.targetDate ? parsed.data.targetDate : null,
    note: parsed.data.note ? parsed.data.note : null,
    status: "active",
  });

  if (insertError) {
    console.error(
      "[saving-goals] gagal membuat target tabungan:",
      insertError.code ?? insertError.message,
    );
    return failure("Target tabungan gagal disimpan. Coba lagi.");
  }

  revalidateFinanceRoutes();
  return success("Target tabungan dibuat.");
}

export async function addGoalContributionAction(
  rawInput: AddGoalContributionActionValues,
): Promise<ActionResult> {
  const parsed = addGoalContributionActionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Periksa kembali nominal atau tanggal setoran.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return sessionExpired();
  }

  // Jangan memakai RPC add_goal_contribution: fungsi itu mengubah updated_at,
  // kolom yang tidak boleh diubah pengguna, sehingga selalu ditolak (42501).
  // Trigger tabel ini sudah memastikan targetnya aktif dan memperbarui statusnya.
  const contribution = {
    goal_id: parsed.data.goalId,
    amount: parsed.data.amount,
    contributed_on: parsed.data.contributedOn,
    note: parsed.data.note ? parsed.data.note : null,
  };
  const { error: insertError } = await supabase
    .from("goal_contributions")
    .insert({
      ...contribution,
      id: parsed.data.clientRequestId,
      user_id: userId,
    });

  if (insertError) {
    // Kiriman yang sama datang lagi: klik ganda, atau balasan sebelumnya hilang.
    // 23514 (target tidak aktif) juga diperiksa, karena kiriman pertama bisa saja
    // yang membuat targetnya tercapai.
    if (insertError.code === "23505" || insertError.code === "23514") {
      const { data: saved } = await supabase
        .from("goal_contributions")
        .select("goal_id, amount, contributed_on, note")
        .eq("id", parsed.data.clientRequestId)
        .eq("user_id", userId)
        .maybeSingle();
      if (saved) revalidateFinanceRoutes();
      if (saved && isSameContribution(saved, contribution)) {
        return success("Setoran sudah tercatat.");
      }
      if (saved)
        return failure(
          `Setoran ${formatCurrency(Number(saved.amount))} tanggal ${formatDate(saved.contributed_on)} dari percobaan sebelumnya ternyata sudah tersimpan. Isian yang sekarang belum. Kalau ini setoran lain, tekan Tambah setoran lagi.`,
          { code: ALREADY_SAVED_CODE },
        );
    }
    console.error(
      "[saving-goals] gagal mencatat setoran:",
      insertError.code ?? insertError.message,
    );
    if (insertError.code === "23514") {
      return failure(
        "Setoran hanya dapat ditambahkan pada target tabungan yang aktif.",
      );
    }
    return failure("Gagal mencatat setoran tabungan.");
  }

  revalidateFinanceRoutes();
  return success("Setoran tabungan ditambahkan.");
}

export async function updateSavingGoalStatusAction(
  goalId: string,
  nextStatus: Extract<GoalStatus, "active" | "paused" | "completed">,
): Promise<ActionResult> {
  if (!goalId || typeof goalId !== "string") {
    return failure("ID target tabungan tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return sessionExpired();
  }

  if (nextStatus === "completed") {
    const [
      { data: goal, error: goalError },
      { data: contributions, error: contribError },
    ] = await Promise.all([
      supabase
        .from("saving_goals")
        .select("target_amount")
        .eq("id", goalId)
        .eq("user_id", userId)
        .maybeSingle(),
      fetchAllRows((from, to) =>
        supabase
          .from("goal_contributions")
          .select("amount")
          .eq("goal_id", goalId)
          .eq("user_id", userId)
          .order("id", { ascending: true })
          .range(from, to),
      ),
    ]);

    if (goalError || contribError) {
      console.error(
        "[saving-goals] gagal memeriksa progres target:",
        (goalError ?? contribError)?.code,
      );
      return failure("Gagal memeriksa progres target. Coba lagi.");
    }
    if (!goal) {
      return failure("Target tabungan tidak ditemukan.");
    }
    const saved = (contributions ?? []).reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0,
    );
    if (saved < Number(goal.target_amount || 0)) {
      return failure("Target belum tercapai. Tambah setoran dulu, ya.");
    }
  }

  const { data: updated, error: updateError } = await supabase
    .from("saving_goals")
    .update({
      status: nextStatus,
      completed_at:
        nextStatus === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", goalId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!updated && !updateError) {
    return failure("Target tabungan tidak ditemukan.");
  }

  if (updateError) {
    console.error(
      "[saving-goals] gagal mengubah status target:",
      updateError.code ?? updateError.message,
    );
    return failure("Gagal memperbarui status target tabungan.");
  }

  revalidateFinanceRoutes();
  return success("Status target diperbarui.");
}

export async function deleteSavingGoalAction(
  goalId: string,
): Promise<ActionResult> {
  if (!goalId || typeof goalId !== "string") {
    return failure("ID target tabungan tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return sessionExpired();
  }

  const { data: deleted, error: deleteError } = await supabase
    .from("saving_goals")
    .delete()
    .eq("id", goalId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!deleted && !deleteError) {
    return failure("Target tabungan tidak ditemukan.");
  }

  if (deleteError) {
    console.error(
      "[saving-goals] gagal menghapus target:",
      deleteError.code ?? deleteError.message,
    );
    return failure("Gagal menghapus target tabungan.");
  }

  revalidateFinanceRoutes();
  return success("Target tabungan dihapus.");
}
