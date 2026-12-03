"use server";

import { revalidatePath } from "next/cache";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import {
  createBudgetSchema,
  updateBudgetSchema,
  type CreateBudgetValues,
  type UpdateBudgetValues,
} from "@/lib/validations/budgets";

async function getAuthenticatedUserId() {
  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId =
    !error && typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : null;
  return { supabase, userId };
}

export async function createBudgetAction(
  rawInput: CreateBudgetValues,
): Promise<ActionResult> {
  const parsed = createBudgetSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Periksa kembali detail anggaran Anda.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { error: insertError } = await supabase.from("budgets").insert({
    user_id: userId,
    category_id: parsed.data.categoryId ? parsed.data.categoryId : null,
    amount: parsed.data.amount,
    period: parsed.data.period,
    starts_on: parsed.data.startsOn,
    ends_on: parsed.data.endsOn ? parsed.data.endsOn : null,
    is_active: true,
  });

  if (insertError) {
    console.error(
      "[budgets] gagal membuat anggaran:",
      insertError.code ?? insertError.message,
    );
    return failure("Gagal menyimpan anggaran. Silakan coba lagi.");
  }

  revalidatePath("/budgets");
  revalidatePath("/overview");
  return success("Anggaran berhasil ditambahkan.");
}

export async function updateBudgetAction(
  rawInput: UpdateBudgetValues,
): Promise<ActionResult> {
  const parsed = updateBudgetSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Periksa kembali perubahan anggaran Anda.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { error: updateError } = await supabase
    .from("budgets")
    .update({
      category_id: parsed.data.categoryId ? parsed.data.categoryId : null,
      amount: parsed.data.amount,
      period: parsed.data.period,
      starts_on: parsed.data.startsOn,
      ends_on: parsed.data.endsOn ? parsed.data.endsOn : null,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", userId);

  if (updateError) {
    console.error(
      "[budgets] gagal memperbarui anggaran:",
      updateError.code ?? updateError.message,
    );
    return failure("Gagal memperbarui anggaran. Silakan coba lagi.");
  }

  revalidatePath("/budgets");
  revalidatePath("/overview");
  return success("Perubahan anggaran berhasil disimpan.");
}

export async function toggleBudgetActiveAction(
  budgetId: string,
  nextActive: boolean,
): Promise<ActionResult> {
  if (!budgetId || typeof budgetId !== "string") {
    return failure("ID anggaran tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { error: updateError } = await supabase
    .from("budgets")
    .update({ is_active: nextActive })
    .eq("id", budgetId)
    .eq("user_id", userId);

  if (updateError) {
    console.error(
      "[budgets] gagal mengubah status anggaran:",
      updateError.code ?? updateError.message,
    );
    return failure("Gagal memperbarui status anggaran.");
  }

  revalidatePath("/budgets");
  return success(
    nextActive ? "Anggaran diaktifkan kembali." : "Anggaran dinonaktifkan.",
  );
}

export async function deleteBudgetAction(
  budgetId: string,
): Promise<ActionResult> {
  if (!budgetId || typeof budgetId !== "string") {
    return failure("ID anggaran tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { error: deleteError } = await supabase
    .from("budgets")
    .delete()
    .eq("id", budgetId)
    .eq("user_id", userId);

  if (deleteError) {
    console.error(
      "[budgets] gagal menghapus anggaran:",
      deleteError.code ?? deleteError.message,
    );
    return failure("Gagal menghapus anggaran.");
  }

  revalidatePath("/budgets");
  return success("Anggaran berhasil dihapus.");
}
