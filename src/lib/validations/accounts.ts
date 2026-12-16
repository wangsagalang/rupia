import { z } from "zod";

export const ACCOUNT_TYPE_VALUES = [
  "bank",
  "e_wallet",
  "cash",
  "savings",
  "credit_card",
  "investment",
  "other",
] as const;

const baseAccountObject = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama rekening minimal 2 karakter")
    .max(60, "Nama rekening maksimal 60 karakter"),
  type: z.enum(ACCOUNT_TYPE_VALUES, {
    error: "Pilih jenis rekening",
  }),
  initialBalance: z.coerce
    .number({ error: "Saldo awal harus berupa angka" })
    .finite("Nominal saldo tidak valid")
    .int("Saldo awal harus Rupiah bulat")
    .min(-1_000_000_000_000, "Saldo awal terlalu kecil")
    .max(1_000_000_000_000, "Saldo awal terlalu besar"),
});

export const createAccountSchema = baseAccountObject;

export const updateAccountSchema = baseAccountObject.extend({
  id: z.string().min(1, "ID rekening tidak valid"),
});

export type CreateAccountValues = z.infer<typeof createAccountSchema>;
export type UpdateAccountValues = z.infer<typeof updateAccountSchema>;
