import { z } from "zod";

export const ACCOUNT_TYPE_VALUES = [
  "cash",
  "bank",
  "e_wallet",
  "savings",
  "investment",
  "credit_card",
  "other",
] as const;

export const createAccountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama rekening minimal 2 karakter")
    .max(50, "Nama rekening maksimal 50 karakter"),
  type: z.enum(ACCOUNT_TYPE_VALUES, {
    error: "Pilih jenis rekening",
  }),
  initialBalance: z.coerce
    .number({ error: "Saldo awal harus berupa angka" })
    .finite("Saldo awal tidak valid")
    .min(-1_000_000_000_000, "Saldo awal terlalu kecil")
    .max(1_000_000_000_000, "Saldo awal terlalu besar"),
  currency: z
    .string()
    .trim()
    .min(3, "Kode mata uang minimal 3 huruf")
    .max(6, "Kode mata uang maksimal 6 huruf")
    .default("IDR"),
});

export type CreateAccountValues = z.infer<typeof createAccountSchema>;
