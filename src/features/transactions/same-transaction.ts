import type { Tables } from "@/types/db";

/** Kiriman sebelumnya sudah tersimpan, tetapi isiannya kini berbeda. */
export const ALREADY_SAVED_CODE = "already_saved";

type TransactionContent = Pick<
  Tables<"transactions">,
  | "type"
  | "account_id"
  | "transfer_account_id"
  | "category_id"
  | "amount"
  | "occurred_on"
  | "note"
>;

/** Benar bila kiriman ulang berisi transaksi yang sama dengan yang tersimpan. */
export function isSameTransaction(
  saved: TransactionContent,
  sent: TransactionContent,
): boolean {
  return (
    saved.type === sent.type &&
    saved.account_id === sent.account_id &&
    saved.transfer_account_id === sent.transfer_account_id &&
    saved.category_id === sent.category_id &&
    Number(saved.amount) === Number(sent.amount) &&
    saved.occurred_on === sent.occurred_on &&
    saved.note === sent.note
  );
}
