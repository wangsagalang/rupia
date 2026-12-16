"use server";

import { shiftDateKey } from "@/lib/analytics/daily";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { revalidateFinanceRoutes } from "@/lib/revalidate-finance";
import { getAuthenticatedClient } from "@/lib/supabase/auth";
import {
  createAccountSchema,
  updateAccountSchema,
  type CreateAccountValues,
  type UpdateAccountValues,
} from "@/lib/validations/accounts";

export async function createAccountAction(
  rawInput: CreateAccountValues,
): Promise<ActionResult> {
  const parsed = createAccountSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Cek lagi detail rekeningnya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
  }

  const { error: insertError } = await supabase.from("accounts").insert({
    user_id: userId,
    name: parsed.data.name,
    type: parsed.data.type,
    currency: "IDR",
    initial_balance: parsed.data.initialBalance,
    is_archived: false,
  });

  if (insertError) {
    if (insertError.code === "23505") {
      return failure("Nama rekening aktif itu sudah dipakai.", {
        fieldErrors: { name: ["Nama rekening aktif sudah dipakai"] },
      });
    }
    console.error(
      "[accounts] gagal membuat rekening:",
      insertError.code ?? insertError.message,
    );
    return failure("Rekening gagal disimpan. Coba lagi.");
  }

  revalidateFinanceRoutes();
  return success("Rekening ditambahkan.");
}

export async function updateAccountAction(
  rawInput: UpdateAccountValues,
): Promise<ActionResult> {
  const parsed = updateAccountSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Cek lagi perubahan rekeningnya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
  }

  const { data: updated, error: updateError } = await supabase
    .from("accounts")
    .update({
      name: parsed.data.name,
      type: parsed.data.type,
      initial_balance: parsed.data.initialBalance,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!updated && !updateError) {
    return failure("Rekening tidak ditemukan atau sudah dihapus.");
  }

  if (updateError) {
    if (updateError.code === "23505") {
      return failure("Nama rekening aktif itu sudah dipakai.", {
        fieldErrors: { name: ["Nama rekening aktif sudah dipakai"] },
      });
    }
    console.error(
      "[accounts] gagal memperbarui rekening:",
      updateError.code ?? updateError.message,
    );
    return failure("Rekening gagal diperbarui. Coba lagi.");
  }

  revalidateFinanceRoutes();
  return success("Perubahan rekening tersimpan.");
}

export async function toggleArchiveAccountAction(
  accountId: string,
  nextArchived: boolean,
): Promise<ActionResult> {
  if (!accountId || typeof accountId !== "string") {
    return failure("ID rekening tidak valid.");
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return failure("Sesimu sudah habis. Masuk lagi, ya.");
  }

  const { data: updated, error: updateError } = await supabase
    .from("accounts")
    .update({ is_archived: nextArchived })
    .eq("id", accountId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (!updated && !updateError) {
    return failure("Rekening tidak ditemukan atau sudah dihapus.");
  }

  if (updateError) {
    console.error(
      "[accounts] gagal mengubah status arsip:",
      updateError.code ?? updateError.message,
    );
    return failure("Gagal memperbarui status rekening.");
  }

  if (!nextArchived) {
    // Jangan mengejar pemasukan rutin yang jatuh tempo selama rekening diarsipkan.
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
      const { error: scheduleError } = await supabase
        .from("recurring_incomes")
        .update({ last_generated_on: shiftDateKey(todayKey, -1) })
        .eq("user_id", userId)
        .eq("account_id", accountId)
        .eq("is_active", true);
      if (scheduleError) {
        console.error(
          "[accounts] gagal mereset jadwal pemasukan rutin:",
          scheduleError.code ?? scheduleError.message,
        );
      }
    }
  }

  revalidateFinanceRoutes();
  return success(
    nextArchived ? "Rekening diarsipkan." : "Rekening diaktifkan kembali.",
  );
}
