import type { TransitionStartFunction } from "react";
import {
  deleteTransactionAction,
  restoreTransactionAction,
} from "@/features/transactions/actions";
import type { DeletedTransaction } from "@/features/transactions/restore";
import {
  callAction,
  showActionProblem,
  showActionSuccess,
} from "@/lib/call-action";

/** Menghapus transaksi dengan tombol "Urungkan" di pesan suksesnya. */
export function useTransactionRemoval(
  startTransition: TransitionStartFunction,
) {
  const restore = (deleted: DeletedTransaction) => {
    startTransition(async () => {
      const result = await callAction(() => restoreTransactionAction(deleted));
      if (result?.ok) {
        showActionSuccess(result.message);
        return;
      }
      showActionProblem(
        "Transaksi belum dikembalikan",
        result?.error ?? "Periksa internet, lalu coba lagi.",
        { label: "Coba lagi", onClick: () => restore(deleted) },
      );
    });
  };

  /** `onSettled` dipanggil setelah server menjawab, berhasil atau tidak. */
  return (transactionId: string, onSettled: () => void) => {
    startTransition(async () => {
      const result = await callAction(() =>
        deleteTransactionAction(transactionId),
      );
      if (!result) return;
      onSettled();
      if (!result.ok) {
        showActionProblem(result.error);
        return;
      }
      showActionSuccess(result.message, {
        id: transactionId,
        onClick: () => restore(result.deleted),
      });
    });
  };
}
