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
    return failure("Cek lagi detail target tabungannya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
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

  revalidatePath("/saving-goals");
  return success("Target tabungan dibuat.");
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
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
  }

  const { error: rpcError } = await supabase.rpc("add_goal_contribution", {
    p_goal_id: parsed.data.goalId,
    p_amount: parsed.data.amount,
    p_note: parsed.data.note || undefined,
    p_contributed_on: parsed.data.contributedOn,
  });

  if (rpcError) {
    console.error(
      "[saving-goals] gagal mencatat setoran:",
      rpcError.code ?? rpcError.message,
    );
    if (rpcError.code === "23514") {
      return failure(
        "Setoran hanya dapat ditambahkan pada target tabungan yang aktif.",
      );
    }
    return failure("Gagal mencatat setoran tabungan.");
  }

  revalidatePath("/saving-goals");
  revalidatePath("/overview");
  return success("Setoran tabungan ditambahkan.");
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
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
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

  revalidatePath("/saving-goals");
  return success("Status target diperbarui.");
}

export async function deleteSavingGoalAction(
  goalId: string,
): Promise<ActionResult> {
  if (!goalId || typeof goalId !== "string") {
    return failure("ID target tabungan tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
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

  revalidatePath("/saving-goals");
  return success("Target tabungan dihapus.");
}
