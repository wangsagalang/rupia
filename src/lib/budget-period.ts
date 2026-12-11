import {
  DEFAULT_TIMEZONE,
  getTodayKey,
  toProfileDateKey,
} from "@/lib/date-utils";

export type BudgetPeriodType = "weekly" | "monthly" | "yearly" | string;

export interface BudgetPeriodInput {
  period?: BudgetPeriodType | null;
  starts_on?: string | null;
  ends_on?: string | null;
}

export interface BudgetDateWindow {
  startDate: string;
  endDate: string;
}

function parseDateParts(dateKey: string): {
  year: number;
  month: number;
  day: number;
} {
  const [y, m, d] = dateKey.split("-").map(Number);
  return { year: y, month: m, day: d };
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Date-only tidak boleh dikonversi lewat timezone; itu bisa menggeser hari. */
function toDateKeySafe(value: string, timeZone: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return toProfileDateKey(value, timeZone);
}

/**
 * Menghitung rentang tanggal aktif [startDate, endDate] (YYYY-MM-DD) untuk anggaran
 * berdasarkan tipe periode dan tanggal acuan zona waktu profil.
 */
export function getBudgetPeriodWindow(
  budget: BudgetPeriodInput,
  timeZone: string = DEFAULT_TIMEZONE,
  referenceDateKey: string = getTodayKey(timeZone),
): BudgetDateWindow {
  const { year, month, day } = parseDateParts(referenceDateKey);
  const refUtc = new Date(Date.UTC(year, month - 1, day));
  const normalizedPeriod = (budget.period ?? "monthly").toLowerCase();

  let startDate: string;
  let endDate: string;

  if (normalizedPeriod === "weekly") {
    // Senin sebagai awal pekan
    const dayOfWeek = refUtc.getUTCDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(Date.UTC(year, month - 1, day + diffToMonday));
    const sunday = new Date(
      Date.UTC(
        monday.getUTCFullYear(),
        monday.getUTCMonth(),
        monday.getUTCDate() + 6,
      ),
    );
    startDate = formatUtcDate(monday);
    endDate = formatUtcDate(sunday);
  } else if (normalizedPeriod === "yearly") {
    startDate = `${year}-01-01`;
    endDate = `${year}-12-31`;
  } else {
    // Default: monthly
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    endDate = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  }

  if (budget.starts_on) {
    const startsKey = toDateKeySafe(budget.starts_on, timeZone);
    if (startsKey > startDate) {
      startDate = startsKey;
    }
  }

  if (budget.ends_on) {
    const endsKey = toDateKeySafe(budget.ends_on, timeZone);
    if (endsKey < endDate) {
      endDate = endsKey;
    }
  }

  return { startDate, endDate };
}

export function isTransactionInBudgetWindow(
  occurredOn: string,
  window: BudgetDateWindow,
  timeZone: string = DEFAULT_TIMEZONE,
): boolean {
  const txKey = toDateKeySafe(occurredOn, timeZone);
  return txKey >= window.startDate && txKey <= window.endDate;
}
