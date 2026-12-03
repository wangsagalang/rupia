import { z } from "zod";
import { LIFE_STAGE_VALUES } from "@/lib/validations/onboarding";

export const SETTINGS_CURRENCIES = ["IDR", "USD", "SGD", "MYR", "EUR"] as const;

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
    .max(60, "Zona waktu tidak valid"),
});

export type UpdateProfileSettingsValues = z.infer<
  typeof updateProfileSettingsSchema
>;
