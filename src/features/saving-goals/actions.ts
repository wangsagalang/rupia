"use server";

import { revalidatePath } from "next/cache";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import {
  addGoalContributionSchema,
  createSavingGoalSchema,
  type AddGoalContributionValues,
  type CreateSavingGoalValues,
} from "@/lib/validations/saving-goals";
import type { Tables } from "@/types/db";

type GoalStatus = Tables<"saving_goals">["status"];

async function getAuthenticatedUserId() {
  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId =
    !error && typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : null;
  return { supabase, userId };
}

export async function createSavingGoalAction(
  rawInput: CreateSavingGoalValues,
): Promise<ActionResult> {
  const parsed = createSavingGoalSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Periksa kembali detail target tabungan Anda.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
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
    return failure("Gagal menyimpan target tabungan. Silakan coba lagi.");
  }

  revalidatePath("/saving-goals");
  return success("Target tabungan berhasil dibuat.");
}

export async function addGoalContributionAction(
  rawInput: AddGoalContributionValues,
): Promise<ActionResult> {
  const parsed = addGoalContributionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Periksa kembali nominal atau tanggal setoran.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { data: goal, error: goalError } = await supabase
    .from("saving_goals")
    .select("id, target_amount, status")
    .eq("id", parsed.data.goalId)
    .eq("user_id", userId)
    .maybeSingle();

  if (goalError || !goal) {
    return failure("Target tabungan tidak ditemukan.");
  }

  if (goal.status !== "active") {
    return failure(
      "Setoran hanya dapat ditambahkan pada target tabungan yang aktif.",
    );
  }

  const { error: insertError } = await supabase
    .from("goal_contributions")
    .insert({
      user_id: userId,
      goal_id: parsed.data.goalId,
      amount: parsed.data.amount,
      contributed_on: parsed.data.contributedOn,
      note: parsed.data.note ? parsed.data.note : null,
    });

  if (insertError) {
    console.error(
      "[saving-goals] gagal mencatat setoran:",
      insertError.code ?? insertError.message,
    );
    return failure("Gagal mencatat setoran tabungan.");
  }

  const { data: contribs, error: sumError } = await supabase
    .from("goal_contributions")
    .select("amount")
    .eq("goal_id", parsed.data.goalId)
    .eq("user_id", userId);

  if (!sumError && contribs) {
    const savedTotal = contribs.reduce(
      (sum, row) => sum + Number(row.amount || 0),
      0,
    );

    if (savedTotal >= Number(goal.target_amount || 0)) {
      const { error: updateError } = await supabase
        .from("saving_goals")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
        })
        .eq("id", goal.id)
        .eq("user_id", userId)
        .eq("status", "active");

      if (updateError) {
        console.error(
          "[saving-goals] gagal memperbarui status selesai:",
          updateError.code ?? updateError.message,
        );
      }
    }
  }

  revalidatePath("/saving-goals");
  revalidatePath("/overview");
  return success("Setoran tabungan berhasil ditambahkan.");
}

export async function updateSavingGoalStatusAction(
  goalId: string,
  nextStatus: Extract<GoalStatus, "active" | "paused" | "completed">,
): Promise<ActionResult> {
  if (!goalId || typeof goalId !== "string") {
    return failure("ID target tabungan tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { error: updateError } = await supabase
    .from("saving_goals")
    .update({
      status: nextStatus,
      completed_at:
        nextStatus === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", goalId)
    .eq("user_id", userId);

  if (updateError) {
    console.error(
      "[saving-goals] gagal mengubah status target:",
      updateError.code ?? updateError.message,
    );
    return failure("Gagal memperbarui status target tabungan.");
  }

  revalidatePath("/saving-goals");
  return success("Status target tabungan diperbarui.");
}

export async function deleteSavingGoalAction(
  goalId: string,
): Promise<ActionResult> {
  if (!goalId || typeof goalId !== "string") {
    return failure("ID target tabungan tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { error: deleteError } = await supabase
    .from("saving_goals")
    .delete()
    .eq("id", goalId)
    .eq("user_id", userId);

  if (deleteError) {
    console.error(
      "[saving-goals] gagal menghapus target:",
      deleteError.code ?? deleteError.message,
    );
    return failure("Gagal menghapus target tabungan.");
  }

  revalidatePath("/saving-goals");
  return success("Target tabungan berhasil dihapus.");
}
