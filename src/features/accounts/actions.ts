"use server";

import { revalidatePath } from "next/cache";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import {
  createAccountSchema,
  type CreateAccountValues,
} from "@/lib/validations/accounts";

async function getAuthenticatedUserId() {
  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId =
    !error && typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : null;
  return { supabase, userId };
}

export async function createAccountAction(
  rawInput: CreateAccountValues,
): Promise<ActionResult> {
  const parsed = createAccountSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Periksa kembali data rekening Anda.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { error: insertError } = await supabase.from("accounts").insert({
    user_id: userId,
    name: parsed.data.name,
    type: parsed.data.type,
    initial_balance: parsed.data.initialBalance,
    currency: parsed.data.currency.toUpperCase(),
    is_archived: false,
  });

  if (insertError) {
    console.error(
      "[accounts] gagal membuat rekening:",
      insertError.code ?? insertError.message,
    );
    return failure("Gagal menyimpan rekening baru. Silakan coba lagi.");
  }

  revalidatePath("/accounts");
  revalidatePath("/overview");
  return success("Rekening baru berhasil ditambahkan.");
}

export async function toggleArchiveAccountAction(
  accountId: string,
  nextArchived: boolean,
): Promise<ActionResult> {
  if (!accountId || typeof accountId !== "string") {
    return failure("ID rekening tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { error: updateError } = await supabase
    .from("accounts")
    .update({ is_archived: nextArchived })
    .eq("id", accountId)
    .eq("user_id", userId);

  if (updateError) {
    console.error(
      "[accounts] gagal mengubah status arsip:",
      updateError.code ?? updateError.message,
    );
    return failure("Gagal memperbarui status rekening.");
  }

  revalidatePath("/accounts");
  revalidatePath("/overview");
  return success(
    nextArchived
      ? "Rekening dipindahkan ke arsip."
      : "Rekening diaktifkan kembali.",
  );
}
