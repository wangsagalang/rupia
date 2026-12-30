import { z } from "zod";

export const RECURRING_FREQUENCY_VALUES = ["daily", "monthly"] as const;

export const recurringIncomeSchema = z
  .object({
    id: z.string().optional(),
    title: z
      .string()
      .trim()
      .min(2, "Judul minimal 2 karakter")
      .max(60, "Judul maksimal 60 karakter"),
    amount: z
      .number({
        error: (issue) =>
          issue.input === "" || issue.input === undefined
            ? "Isi nominal tiap pemasukan"
            : "Tulis nominal seperti 25.500",
      })
      .finite("Nominal tidak valid")
      .int("Nominal harus Rupiah bulat")
      .positive({
        error: (issue) =>
          Number(issue.input) < 0
            ? "Tulis nominal tanpa tanda minus"
            : "Nominal harus lebih dari 0",
      })
      .max(1_000_000_000_000, "Nominal terlalu besar"),
    accountId: z.string().min(1, "Pilih rekening tujuan"),
    categoryId: z.string().optional(),
    savingGoalId: z.string().optional(),
    note: z
      .string()
      .trim()
      .max(200, "Catatan maksimal 200 karakter")
      .optional(),
    frequency: z.enum(RECURRING_FREQUENCY_VALUES, {
      error: "Pilih jenis jadwal",
    }),
    activeDays: z.array(z.number().int().min(1).max(7)),
    dayOfMonth: z.number().int().min(1).max(31),
    useLastDayOfMonth: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.frequency === "daily" && data.activeDays.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Pilih minimal satu hari",
        path: ["activeDays"],
      });
    }
  });

export type RecurringIncomeValues = z.infer<typeof recurringIncomeSchema>;
