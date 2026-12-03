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
    .min(3, "Kode mata uang minimal 3 huruf")
    .max(6, "Kode mata uang maksimal 6 huruf"),
  timezone: z
    .string()
    .trim()
    .min(3, "Zona waktu wajib diisi")
    .max(64, "Zona waktu terlalu panjang"),
});

export type OnboardingValues = z.infer<typeof onboardingSchema>;
