import { z } from "zod";
import { TRANSACTION_TYPE_VALUES } from "@/lib/validations/transactions";

const id = z.guid();

/**
 * Transaksi yang baru dihapus, apa adanya, supaya bisa dikembalikan. `user_id`
 * sengaja tidak ada: pemiliknya selalu diambil dari sesi, bukan dari browser.
 */
export const deletedTransactionSchema = z.object({
  transaction: z.object({
    id,
    type: z.enum(TRANSACTION_TYPE_VALUES),
    account_id: id,
    transfer_account_id: id.nullable(),
    category_id: id.nullable(),
    amount: z.number().positive(),
    occurred_on: z.iso.date(),
    note: z.string().max(500).nullable(),
    created_at: z.string(),
    client_request_id: id.nullable(),
    recurring_income_id: id.nullable(),
    wa_message_id: z.string().nullable(),
  }),
  /** Setoran target yang ikut terhapus bersama pemasukan otomatis. */
  contributions: z
    .array(
      z.object({
        id,
        goal_id: id,
        amount: z.number(),
        contributed_on: z.iso.date(),
        note: z.string().max(500).nullable(),
        created_at: z.string(),
      }),
    )
    .max(20),
});

export type DeletedTransaction = z.infer<typeof deletedTransactionSchema>;
