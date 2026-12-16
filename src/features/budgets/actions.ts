"use server";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { revalidateFinanceRoutes } from "@/lib/revalidate-finance";
import { getAuthenticatedClient } from "@/lib/supabase/auth";
import {
  createBudgetSchema,
  updateBudgetSchema,
  type CreateBudgetValues,
  type UpdateBudgetValues,
} from "@/lib/validations/budgets";

const DUPLICATE_BUDGET_MESSAGE =
  "Anggaran aktif untuk kategori dan periode itu sudah ada.";

export async function createBudgetAction(
  rawInput: CreateBudgetValues,
): Promise<ActionResult> {
  const parsed = createBudgetSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Cek lagi detail anggarannya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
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
    if (insertError.code === "23505") {
      return failure(DUPLICATE_BUDGET_MESSAGE);
    }
    console.error(
      "[budgets] gagal membuat anggaran:",
      insertError.code ?? insertError.message,
    );
    return failure("Anggaran gagal disimpan. Coba lagi.");
  }

  revalidateFinanceRoutes();
  return success("Anggaran ditambahkan.");
}

export async function updateBudgetAction(
  rawInput: UpdateBudgetValues,
): Promise<ActionResult> {
  const parsed = updateBudgetSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Cek lagi perubahan anggarannya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
  }

  const { data: updated, error: updateError } = await supabase
    .from("budgets")
    .update({
      category_id: parsed.data.categoryId ? parsed.data.categoryId : null,
      amount: parsed.data.amount,
      period: parsed.data.period,
      starts_on: parsed.data.startsOn,
      ends_on: parsed.data.endsOn ? parsed.data.endsOn : null,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!updated && !updateError) {
    return failure("Anggaran tidak ditemukan atau sudah dihapus.");
  }

  if (updateError) {
    if (updateError.code === "23505") {
      return failure(DUPLICATE_BUDGET_MESSAGE);
    }
    console.error(
      "[budgets] gagal memperbarui anggaran:",
      updateError.code ?? updateError.message,
    );
    return failure("Anggaran gagal diperbarui. Coba lagi.");
  }

  revalidateFinanceRoutes();
  return success("Perubahan anggaran tersimpan.");
}

export async function toggleBudgetActiveAction(
  budgetId: string,
  nextActive: boolean,
): Promise<ActionResult> {
  if (!budgetId || typeof budgetId !== "string") {
    return failure("ID anggaran tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
  }

  const { data: updated, error: updateError } = await supabase
    .from("budgets")
    .update({ is_active: nextActive })
    .eq("id", budgetId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!updated && !updateError) {
    return failure("Anggaran tidak ditemukan atau sudah dihapus.");
  }

  if (updateError) {
    if (updateError.code === "23505") {
      return failure(DUPLICATE_BUDGET_MESSAGE);
    }
    console.error(
      "[budgets] gagal mengubah status anggaran:",
      updateError.code ?? updateError.message,
    );
    return failure("Gagal memperbarui status anggaran.");
  }

  revalidateFinanceRoutes();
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

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
  }

  const { data: deleted, error: deleteError } = await supabase
    .from("budgets")
    .delete()
    .eq("id", budgetId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!deleted && !deleteError) {
    return failure("Anggaran tidak ditemukan atau sudah dihapus.");
  }

  if (deleteError) {
    console.error(
      "[budgets] gagal menghapus anggaran:",
      deleteError.code ?? deleteError.message,
    );
    return failure("Gagal menghapus anggaran.");
  }

  revalidateFinanceRoutes();
  return success("Anggaran dihapus.");
}
