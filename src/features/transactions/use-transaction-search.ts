import { useEffect, useState } from "react";
import { searchTransactionsAction } from "@/features/transactions/actions";
import type { TransactionSearch } from "@/features/transactions/search";
import { callAction } from "@/lib/call-action";
import type { Tables } from "@/types/db";

type TransactionRow = Tables<"transactions">;

type SearchState = {
  filterKey: string;
  rows: TransactionRow[];
  matched: number;
  failed: boolean;
};

const TYPING_DELAY_MS = 300;

/**
 * Mencari di seluruh riwayat lewat server. Dipakai bila browser hanya memegang
 * sebagian transaksi; `enabled` false berarti penyaringan cukup di browser.
 *
 * `version` berubah setiap kali data halaman dimuat ulang (misalnya setelah
 * edit), supaya hasil pencarian ikut diperbarui.
 */
export function useTransactionSearch(
  { query, month, type, limit }: TransactionSearch,
  { enabled, version }: { enabled: boolean; version: unknown },
) {
  const [state, setState] = useState<SearchState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const filterKey = JSON.stringify([query, month, type]);

  useEffect(() => {
    if (!enabled) return;
    let isCurrent = true;
    const timer = setTimeout(async () => {
      const result = await callAction(() =>
        searchTransactionsAction({ query, month, type, limit }),
      );
      if (!isCurrent) return;
      setState((previous) => {
        if (result?.ok) {
          return {
            filterKey,
            rows: result.transactions,
            matched: result.matched,
            failed: false,
          };
        }
        // Hasil lama untuk filter yang sama masih benar; jangan dibuang.
        return previous?.filterKey === filterKey
          ? { ...previous, failed: true }
          : { filterKey, rows: [], matched: 0, failed: true };
      });
    }, TYPING_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [enabled, version, attempt, filterKey, query, month, type, limit]);

  const current = enabled && state?.filterKey === filterKey ? state : null;
  return {
    rows: current?.rows ?? [],
    matched: current?.matched ?? 0,
    isLoading: enabled && !current,
    hasFailed: Boolean(current?.failed),
    retry: () => {
      setState((previous) =>
        previous && previous.rows.length > 0
          ? { ...previous, failed: false }
          : null,
      );
      setAttempt((value) => value + 1);
    },
  };
}
