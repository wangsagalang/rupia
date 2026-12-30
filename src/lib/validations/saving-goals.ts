import { z } from "zod";
import { isValidDateKey } from "@/lib/date-utils";

export const createSavingGoalSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama target tabungan minimal 2 karakter")
    .max(80, "Nama target tabungan maksimal 80 karakter"),
  targetAmount: z.coerce
    .number({ error: "Target nominal harus berupa angka" })
    .finite("Target nominal tidak valid")
    .int("Target nominal harus Rupiah bulat")
    .positive("Target nominal harus lebih dari 0")
    .max(1_000_000_000_000, "Target nominal terlalu besar"),
  targetDate: z
    .string()
    .trim()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Tanggal target tidak valid")
    .refine((value) => value === "" || isValidDateKey(value), {
      message: "Tanggal target tidak valid",
    })
    .optional(),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter").optional(),
});

export const addGoalContributionSchema = z.object({
  goalId: z.string().min(1, "Pilih target tabungan"),
  amount: z.coerce
    .number({ error: "Nominal setoran harus berupa angka" })
    .finite("Nominal setoran tidak valid")
    .int("Nominal setoran harus Rupiah bulat")
    .positive("Nominal setoran harus lebih dari 0")
    .max(1_000_000_000_000, "Nominal setoran terlalu besar"),
  contributedOn: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal setoran tidak valid")
    .refine(isValidDateKey, "Tanggal setoran tidak valid"),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter").optional(),
});

/** Kiriman ke server; ID yang sama tidak pernah tercatat dua kali. */
export const addGoalContributionActionSchema = addGoalContributionSchema.extend(
  { clientRequestId: z.guid("ID permintaan tidak valid") },
);

export type AddGoalContributionActionValues = z.infer<
  typeof addGoalContributionActionSchema
>;
export type CreateSavingGoalValues = z.infer<typeof createSavingGoalSchema>;
export type AddGoalContributionValues = z.infer<
  typeof addGoalContributionSchema
>;
