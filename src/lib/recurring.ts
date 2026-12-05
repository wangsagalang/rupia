import type { Tables } from "@/types/db";

export const WEEKDAYS = [
  { value: 1, short: "Sen", label: "Senin" },
  { value: 2, short: "Sel", label: "Selasa" },
  { value: 3, short: "Rab", label: "Rabu" },
  { value: 4, short: "Kam", label: "Kamis" },
  { value: 5, short: "Jum", label: "Jumat" },
  { value: 6, short: "Sab", label: "Sabtu" },
  { value: 7, short: "Min", label: "Minggu" },
] as const;

export type ScheduleShape = Pick<
  Tables<"recurring_incomes">,
  "frequency" | "active_days" | "day_of_month" | "use_last_day_of_month"
>;

export function isoWeekday(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00Z`).getUTCDay() || 7;
}

export function daysInMonthOf(dateKey: string): number {
  const [year, month] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isScheduleDueOn(s: ScheduleShape, dateKey: string): boolean {
  if (s.frequency === "daily") {
    return s.active_days.includes(isoWeekday(dateKey));
  }
  if (s.frequency === "monthly") {
    const day = Number(dateKey.slice(8, 10));
    const last = daysInMonthOf(dateKey);
    if (s.use_last_day_of_month) return day === last;
    return day === Math.min(s.day_of_month ?? 1, last);
  }
  return false;
}

export function describeSchedule(s: ScheduleShape): string {
  if (s.frequency === "monthly") {
    return s.use_last_day_of_month
      ? "Setiap akhir bulan"
      : `Setiap tanggal ${s.day_of_month ?? 1}`;
  }
  const days = [...s.active_days].sort((a, b) => a - b);
  if (days.length === 7) return "Setiap hari";
  return WEEKDAYS.filter((d) => days.includes(d.value))
    .map((d) => d.short)
    .join(", ");
}
