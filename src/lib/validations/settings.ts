import { z } from "zod";
import { isValidTimeZone } from "@/lib/date-utils";
import { LIFE_STAGE_VALUES } from "@/lib/validations/onboarding";

// RUPIA adalah aplikasi IDR. Konversi mata uang belum didukung, jadi
// jangan biarkan preferensi ini mencampur saldo antar mata uang.
export const SETTINGS_CURRENCIES = ["IDR"] as const;

export const updateProfileSettingsSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Nama tampilan minimal 2 karakter")
    .max(60, "Nama tampilan maksimal 60 karakter"),
  lifeStage: z.enum(LIFE_STAGE_VALUES, {
    error: "Pilih tahap kehidupan",
  }),
  currency: z.enum(SETTINGS_CURRENCIES, {
    error: "Pilih mata uang utama",
  }),
  timezone: z
    .string()
    .trim()
    .min(2, "Zona waktu tidak valid")
    .max(60, "Zona waktu tidak valid")
    .refine(isValidTimeZone, "Zona waktu tidak dikenali"),
});

export type UpdateProfileSettingsValues = z.infer<
  typeof updateProfileSettingsSchema
>;
