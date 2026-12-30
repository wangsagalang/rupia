"use server";

import {
  failure,
  sessionExpired,
  success,
  type ActionFailure,
  type ActionResult,
} from "@/lib/action-result";
import {
  ALREADY_SAVED_CODE,
  isSameTransaction,
} from "@/features/transactions/same-transaction";
import {
  buildSearchFilter,
  transactionSearchSchema,
  type TransactionSearch,
} from "@/features/transactions/search";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { isFutureDateKey } from "@/lib/date-utils";
import { formatCurrency, formatDate } from "@/lib/format";
import { monthRange } from "@/lib/month-key";
import { revalidateFinanceRoutes } from "@/lib/revalidate-finance";
import { getAuthenticatedClient } from "@/lib/supabase/auth";
import type { Tables } from "@/types/db";
import {
  createTransactionActionSchema,
  updateTransactionSchema,
  type CreateTransactionActionValues,
  type UpdateTransactionValues,
} from "@/lib/validations/transactions";

export type SearchTransactionsResult =
  | { ok: true; transactions: Tables<"transactions">[]; matched: number }
  | ActionFailure;

/** Mencari dan menyaring seluruh riwayat, terbaru lebih dulu. */
export async function searchTransactionsAction(
  rawInput: TransactionSearch,
): Promise<SearchTransactionsResult> {
  const parsed = transactionSearchSchema.safeParse(rawInput);
  if (!parsed.success) return failure("Pencarian tidak valid.");
  const { query, month, type, limit } = parsed.data;

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) return sessionExpired();

  let searchFilter = "";
  if (query) {
    const [accounts, categories] = await Promise.all([
      supabase.from("accounts").select("id, name").eq("user_id", userId),
      supabase.from("categories").select("id, name"),
    ]);
    if (accounts.error || categories.error) {
      console.error(
        "[transactions] gagal memuat nama untuk pencarian:",
        accounts.error?.code ?? categories.error?.code,
      );
      return failure("Pencarian gagal. Coba lagi.");
    }
    searchFilter = buildSearchFilter(query, accounts.data, categories.data);
  }

  const loadRange = (from: number, to: number) => {
    let request = supabase
      .from("transactions")
      .select("*", { count: "exact" })
      .eq("user_id", userId);
    if (type !== "all") request = request.eq("type", type);
    if (month) {
      const { from: firstDay, to: lastDay } = monthRange(month);
      request = request
        .gte("occurred_on", firstDay)
        .lte("occurred_on", lastDay);
    }
    if (searchFilter) request = request.or(searchFilter);
    return request
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);
  };

  // Supabase membatasi 1.000 baris per permintaan.
  const pageSize = 1000;
  const transactions: Tables<"transactions">[] = [];
  let matched = 0;
  do {
    const from = transactions.length;
    const { data, count, error } = await loadRange(
      from,
      Math.min(from + pageSize, limit) - 1,
    );
    if (error) {
      console.error("[transactions] pencarian gagal:", error.code);
      return failure("Pencarian gagal. Coba lagi.");
    }
    matched = count ?? 0;
    if (data.length === 0) break;
    transactions.push(...data);
  } while (transactions.length < Math.min(limit, matched));

  return { ok: true, transactions, matched };
}

/**
 * Saldo rekening menjumlahkan semua transaksi, jadi yang belum terjadi tidak
 * boleh dicatat. Diperiksa di server memakai zona waktu profil: tanggal di
 * browser bisa basi bila halaman dibiarkan terbuka melewati tengah malam.
 */
async function rejectFutureDate(
  { supabase, userId }: Awaited<ReturnType<typeof getAuthenticatedClient>>,
  occurredOn: string,
): Promise<ActionFailure | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId ?? "")
    .maybeSingle();
  if (!isFutureDateKey(occurredOn, profile?.timezone ?? DEFAULT_TIMEZONE)) {
    return null;
  }
  return failure("Tanggal transaksinya belum terjadi.", {
    fieldErrors: {
      occurredOn: [
        "Tanggal ini belum terjadi. Pilih hari ini atau sebelumnya.",
      ],
    },
  });
}

export async function createTransactionAction(
  rawInput: CreateTransactionActionValues,
): Promise<ActionResult> {
  const parsed = createTransactionActionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Cek lagi detail transaksinya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return sessionExpired();
  }

  const futureDate = await rejectFutureDate(
    { supabase, userId },
    parsed.data.occurredOn,
  );
  if (futureDate) return futureDate;

  const isTransfer = parsed.data.type === "transfer";

  const transaction = {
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
  };

  const { error: insertError } = await supabase.from("transactions").insert({
    ...transaction,
    user_id: userId,
    client_request_id: parsed.data.clientRequestId,
  });

  if (insertError) {
    // Request yang sama dikirim ulang (mis. respons jaringan hilang):
    // kiriman pertama sudah tersimpan, jadi jangan dicatat dobel.
    if (insertError.code === "23505") {
      const { data: saved } = await supabase
        .from("transactions")
        .select(
          "type, account_id, transfer_account_id, category_id, amount, occurred_on, note",
        )
        .eq("user_id", userId)
        .eq("client_request_id", parsed.data.clientRequestId)
        .maybeSingle();
      if (!saved) return failure("Transaksi gagal disimpan. Coba lagi.");

      revalidateFinanceRoutes();
      if (isSameTransaction(saved, transaction)) {
        return success("Transaksi sudah tercatat.");
      }
      // Isian sudah diubah: bisa koreksi, bisa transaksi baru. Jangan menebak.
      return failure(
        `Transaksi ${formatCurrency(Number(saved.amount))} tanggal ${formatDate(saved.occurred_on)} dari percobaan sebelumnya ternyata sudah tersimpan. Isian yang sekarang belum. Kalau ini koreksi, edit transaksi itu di riwayat. Kalau ini transaksi lain, tekan Simpan lagi.`,
        { code: ALREADY_SAVED_CODE },
      );
    }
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

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return sessionExpired();
  }

  const futureDate = await rejectFutureDate(
    { supabase, userId },
    parsed.data.occurredOn,
  );
  if (futureDate) return futureDate;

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

  const { supabase, userId } = await getAuthenticatedClient();
  if (!userId) {
    return sessionExpired();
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
