export type BudgetPeriod = "weekly" | "monthly" | "yearly";

export interface BudgetWindowInput {
  period?: string | null;
  starts_on?: string | null;
  ends_on?: string | null;
}

function parseDateKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return { year, month, day };
}

function formatDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Menambah periode tanpa overflow JavaScript.
 * Contoh: 31 Jan + 1 bulan = 28/29 Feb, bukan 3 Maret.
 */
export function addPeriodKey(
  key: string,
  period: string | null | undefined,
  steps: number,
): string {
  const { year, month, day } = parseDateKey(key);
  const normalized = (period ?? "monthly").toLowerCase();

  if (normalized === "weekly") {
    const date = new Date(Date.UTC(year, month - 1, day + steps * 7));
    return formatDateKey(date);
  }

  if (normalized === "yearly") {
    const targetYear = year + steps;
    const lastDay = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();
    return `${targetYear}-${String(month).padStart(2, "0")}-${String(
      Math.min(day, lastDay),
    ).padStart(2, "0")}`;
  }

  const targetMonth = month - 1 + steps;
  const targetYear = year + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  const lastDay = new Date(
    Date.UTC(targetYear, normalizedMonth + 1, 0),
  ).getUTCDate();

  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(
    Math.min(day, lastDay),
  ).padStart(2, "0")}`;
}

function compareDateKeys(a: string, b: string) {
  return a.localeCompare(b);
}

function monthsBetween(from: string, to: string) {
  const a = parseDateKey(from);
  const b = parseDateKey(to);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

/**
 * Window budget yang anchored ke starts_on, dengan end exclusive.
 * Dipakai server dan client agar angkanya tidak berbeda.
 */
export function getBudgetWindow(
  budget: BudgetWindowInput,
  todayKey: string,
): { startDate: string; endDate: string } {
  const period = (budget.period ?? "monthly").toLowerCase();
  const anchor = budget.starts_on || todayKey;

  if (compareDateKeys(todayKey, anchor) < 0) {
    return {
      startDate: anchor,
      endDate: addPeriodKey(anchor, period, 1),
    };
  }

  let steps = 0;

  if (period === "weekly") {
    const start = new Date(`${anchor}T00:00:00Z`).getTime();
    const end = new Date(`${todayKey}T00:00:00Z`).getTime();
    steps = Math.floor((end - start) / (7 * 86_400_000));
  } else if (period === "yearly") {
    steps = parseDateKey(todayKey).year - parseDateKey(anchor).year;
  } else {
    steps = monthsBetween(anchor, todayKey);
  }

  let startDate = addPeriodKey(anchor, period, Math.max(0, steps));
  while (compareDateKeys(startDate, todayKey) > 0 && steps > 0) {
    steps -= 1;
    startDate = addPeriodKey(anchor, period, steps);
  }

  let endDate = addPeriodKey(startDate, period, 1);

  if (budget.ends_on) {
    const endInclusive = new Date(`${budget.ends_on}T00:00:00Z`);
    endInclusive.setUTCDate(endInclusive.getUTCDate() + 1);
    const capped = formatDateKey(endInclusive);
    if (compareDateKeys(capped, endDate) < 0) endDate = capped;
  }

  return { startDate, endDate };
}
