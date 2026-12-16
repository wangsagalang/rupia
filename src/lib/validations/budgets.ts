import { z } from "zod";
import { isValidDateKey } from "@/lib/date-utils";

export const BUDGET_PERIOD_VALUES = ["weekly", "monthly", "yearly"] as const;

const baseBudgetObject = z.object({
  categoryId: z.string().optional(),
  amount: z.coerce
    .number({ error: "Batas anggaran harus berupa angka" })
    .finite("Nominal anggaran tidak valid")
    .int("Batas anggaran harus Rupiah bulat")
    .positive("Batas anggaran harus lebih dari 0")
    .max(1_000_000_000_000, "Nominal anggaran terlalu besar"),
  period: z.enum(BUDGET_PERIOD_VALUES, {
    error: "Pilih periode anggaran",
  }),
  startsOn: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai tidak valid")
    .refine(isValidDateKey, "Tanggal mulai tidak valid"),
  endsOn: z
    .string()
    .trim()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Tanggal selesai tidak valid")
    .refine((value) => value === "" || isValidDateKey(value), {
      message: "Tanggal selesai tidak valid",
    })
    .optional(),
});

function validateBudgetDates(
  data: z.infer<typeof baseBudgetObject>,
  ctx: z.RefinementCtx,
) {
  if (data.endsOn && data.endsOn < data.startsOn) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Tanggal selesai tidak boleh sebelum tanggal mulai",
      path: ["endsOn"],
    });
  }
}

export const createBudgetSchema =
  baseBudgetObject.superRefine(validateBudgetDates);

export const updateBudgetSchema = baseBudgetObject
  .extend({
    id: z.string().min(1, "ID anggaran tidak valid"),
  })
  .superRefine(validateBudgetDates);

export type CreateBudgetValues = z.infer<typeof createBudgetSchema>;
export type UpdateBudgetValues = z.infer<typeof updateBudgetSchema>;
