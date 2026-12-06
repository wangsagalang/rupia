import { z } from "zod";

export const LIFE_STAGE_VALUES = [
  "high_school",
  "university",
  "working",
  "other",
] as const;

export const onboardingSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Nama panggilan minimal 2 karakter")
    .max(60, "Nama panggilan maksimal 60 karakter"),
  lifeStage: z.enum(LIFE_STAGE_VALUES, {
    error: "Pilih tahap aktivitas Anda saat ini",
  }),
  currency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "Kode mata uang harus 3 huruf"),
  timezone: z
    .string()
    .trim()
    .min(3, "Zona waktu wajib diisi")
    .max(64, "Zona waktu terlalu panjang"),
});

export type OnboardingValues = z.infer<typeof onboardingSchema>;
