"use server";

import { revalidatePath } from "next/cache";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import {
  createTransactionSchema,
  type CreateTransactionValues,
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

export async function createTransactionAction(
  rawInput: CreateTransactionValues,
): Promise<ActionResult> {
  const parsed = createTransactionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Periksa kembali detail transaksi Anda.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const isTransfer = parsed.data.type === "transfer";
  const categoryId =
    !isTransfer && parsed.data.categoryId ? parsed.data.categoryId : null;
  const transferAccountId =
    isTransfer && parsed.data.transferAccountId
      ? parsed.data.transferAccountId
      : null;

  const { error: insertError } = await supabase.from("transactions").insert({
    user_id: userId,
    type: parsed.data.type,
    account_id: parsed.data.accountId,
    transfer_account_id: transferAccountId,
    category_id: categoryId,
    amount: parsed.data.amount,
    occurred_on: parsed.data.occurredOn,
    note: parsed.data.note ? parsed.data.note : null,
  });

  if (insertError) {
    console.error(
      "[transactions] gagal menyimpan transaksi:",
      insertError.code ?? insertError.message,
    );
    return failure("Gagal menyimpan transaksi. Silakan coba lagi.");
  }

  revalidatePath("/transactions");
  revalidatePath("/accounts");
  revalidatePath("/overview");
  return success("Transaksi berhasil dicatat.");
}

export async function deleteTransactionAction(
  transactionId: string,
): Promise<ActionResult> {
  if (!transactionId || typeof transactionId !== "string") {
    return failure("ID transaksi tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { error: deleteError } = await supabase
    .from("transactions")
    .delete()
    .eq("id", transactionId)
    .eq("user_id", userId);

  if (deleteError) {
    console.error(
      "[transactions] gagal menghapus transaksi:",
      deleteError.code ?? deleteError.message,
    );
    return failure("Gagal menghapus transaksi.");
  }

  revalidatePath("/transactions");
  revalidatePath("/accounts");
  revalidatePath("/overview");
  return success("Transaksi berhasil dihapus.");
}
