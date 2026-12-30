import { z } from "zod";
import { isValidDateKey } from "@/lib/date-utils";

export const TRANSACTION_TYPE_VALUES = [
  "expense",
  "income",
  "transfer",
] as const;

const baseTransactionObject = z.object({
  type: z.enum(TRANSACTION_TYPE_VALUES, {
    error: "Pilih jenis transaksi",
  }),
  accountId: z.string().min(1, "Pilih rekening utama"),
  transferAccountId: z.string().optional(),
  categoryId: z.string().optional(),
  amount: z.coerce
    .number({ error: "Tulis nominal seperti 25.500" })
    .finite("Nominal tidak valid")
    .int("Nominal Rupiah tidak boleh desimal")
    .positive({
      error: (issue) =>
        Number(issue.input) < 0
          ? "Tulis nominal tanpa tanda minus"
          : "Nominal harus lebih dari 0",
    })
    .max(1_000_000_000_000, "Nominal terlalu besar"),
  occurredOn: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal transaksi tidak valid")
    .refine(isValidDateKey, "Tanggal transaksi tidak valid"),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter").optional(),
});

function validateTransactionRules(
  data: z.infer<typeof baseTransactionObject>,
  ctx: z.RefinementCtx,
) {
  if (data.type === "transfer") {
    if (!data.transferAccountId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Pilih rekening tujuan transfer",
        path: ["transferAccountId"],
      });
    } else if (data.transferAccountId === data.accountId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Rekening tujuan harus berbeda dari rekening asal",
        path: ["transferAccountId"],
      });
    }
  }
}

export const createTransactionSchema = baseTransactionObject.superRefine(
  validateTransactionRules,
);

const CLIENT_REQUEST_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const createTransactionActionSchema = baseTransactionObject
  .extend({
    clientRequestId: z
      .string()
      .regex(CLIENT_REQUEST_ID_RE, "ID permintaan tidak valid"),
  })
  .superRefine(validateTransactionRules);

export const updateTransactionSchema = baseTransactionObject
  .extend({
    id: z.string().min(1, "ID transaksi tidak valid"),
  })
  .superRefine(validateTransactionRules);

export type CreateTransactionValues = z.infer<typeof createTransactionSchema>;
export type CreateTransactionActionValues = z.infer<
  typeof createTransactionActionSchema
>;
export type UpdateTransactionValues = z.infer<typeof updateTransactionSchema>;
