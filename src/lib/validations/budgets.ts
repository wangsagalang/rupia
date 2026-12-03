import { z } from "zod";

export const BUDGET_PERIOD_VALUES = ["weekly", "monthly", "yearly"] as const;

export const createBudgetSchema = z
  .object({
    categoryId: z.string().optional(),
    amount: z.coerce
      .number({ error: "Batas anggaran harus berupa angka" })
      .finite("Nominal anggaran tidak valid")
      .positive("Batas anggaran harus lebih dari 0")
      .max(1_000_000_000_000, "Nominal anggaran terlalu besar"),
    period: z.enum(BUDGET_PERIOD_VALUES, {
      error: "Pilih periode anggaran",
    }),
    startsOn: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai tidak valid"),
    endsOn: z
      .string()
      .trim()
      .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Tanggal selesai tidak valid")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.endsOn && data.endsOn < data.startsOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Tanggal selesai tidak boleh sebelum tanggal mulai",
        path: ["endsOn"],
      });
    }
  });

export type CreateBudgetValues = z.infer<typeof createBudgetSchema>;
