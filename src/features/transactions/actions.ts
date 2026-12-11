"use server";

import { revalidatePath } from "next/cache";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import {
  createTransactionSchema,
  updateTransactionSchema,
  type CreateTransactionValues,
  type UpdateTransactionValues,
} from "@/lib/validations/transactions";

async function getAuthenticatedUserId() {
  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId =
    !error && typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : null;
  return { supabase, userId };
}

function revalidateFinanceRoutes() {
  revalidatePath("/transactions");
  revalidatePath("/accounts");
  revalidatePath("/overview");
  revalidatePath("/budgets");
  revalidatePath("/analytics");
  revalidatePath("/calendar");
  revalidatePath("/reports");
  revalidatePath("/financial-journey");
}

export async function createTransactionAction(
  rawInput: CreateTransactionValues,
): Promise<ActionResult> {
  const parsed = createTransactionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Cek lagi detail transaksinya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
  }

  const isTransfer = parsed.data.type === "transfer";

  const { error: insertError } = await supabase.from("transactions").insert({
    user_id: userId,
    type: parsed.data.type,
    account_id: parsed.data.accountId,
    transfer_account_id: isTransfer
      ? (parsed.data.transferAccountId ?? null)
      : null,
    category_id:
      !isTransfer && parsed.data.categoryId ? parsed.data.categoryId : null,
    amount: parsed.data.amount,
    occurred_on: parsed.data.occurredOn,
    note: parsed.data.note ? parsed.data.note : null,
  });

  if (insertError) {
    console.error(
      "[transactions] gagal menyimpan transaksi:",
      insertError.code ?? insertError.message,
    );
    return failure("Transaksi gagal disimpan. Coba lagi.");
  }

  revalidateFinanceRoutes();
  return success("Transaksi tercatat.");
}

export async function updateTransactionAction(
  rawInput: UpdateTransactionValues,
): Promise<ActionResult> {
  const parsed = updateTransactionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Cek lagi perubahan transaksinya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
  }

  const isTransfer = parsed.data.type === "transfer";

  const { data: updated, error: updateError } = await supabase
    .from("transactions")
    .update({
      type: parsed.data.type,
      account_id: parsed.data.accountId,
      transfer_account_id: isTransfer
        ? (parsed.data.transferAccountId ?? null)
        : null,
      category_id:
        !isTransfer && parsed.data.categoryId ? parsed.data.categoryId : null,
      amount: parsed.data.amount,
      occurred_on: parsed.data.occurredOn,
      note: parsed.data.note ? parsed.data.note : null,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!updated && !updateError) {
    return failure("Transaksi tidak ditemukan atau sudah dihapus.");
  }

  if (updateError) {
    console.error(
      "[transactions] gagal memperbarui transaksi:",
      updateError.code ?? updateError.message,
    );
    return failure("Transaksi gagal diperbarui. Coba lagi.");
  }

  revalidateFinanceRoutes();
  return success("Perubahan transaksi tersimpan.");
}

export async function deleteTransactionAction(
  transactionId: string,
): Promise<ActionResult> {
  if (!transactionId || typeof transactionId !== "string") {
    return failure("ID transaksi tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
  }

  const { data: deleted, error: deleteError } = await supabase
    .from("transactions")
    .delete()
    .eq("id", transactionId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!deleted && !deleteError) {
    return failure("Transaksi tidak ditemukan atau sudah dihapus.");
  }

  if (deleteError) {
    console.error(
      "[transactions] gagal menghapus transaksi:",
      deleteError.code ?? deleteError.message,
    );
    return failure("Transaksi gagal dihapus. Coba lagi.");
  }

  revalidateFinanceRoutes();
  return success("Transaksi dihapus.");
}
