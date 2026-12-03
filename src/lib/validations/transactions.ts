import { z } from "zod";

export const TRANSACTION_TYPE_VALUES = [
  "expense",
  "income",
  "transfer",
] as const;

export const createTransactionSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPE_VALUES, {
      error: "Pilih jenis transaksi",
    }),
    accountId: z.string().min(1, "Pilih rekening sumber"),
    transferAccountId: z.string().optional(),
    categoryId: z.string().optional(),
    amount: z.coerce
      .number({ error: "Nominal harus berupa angka" })
      .finite("Nominal tidak valid")
      .positive("Nominal harus lebih dari 0")
      .max(1_000_000_000_000, "Nominal terlalu besar"),
    occurredOn: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
    note: z
      .string()
      .trim()
      .max(200, "Catatan maksimal 200 karakter")
      .optional(),
  })
  .superRefine((data, ctx) => {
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
  });

export type CreateTransactionValues = z.infer<typeof createTransactionSchema>;
