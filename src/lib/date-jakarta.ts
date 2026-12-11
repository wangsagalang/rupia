export const JAKARTA_TIMEZONE = "Asia/Jakarta";

export function getJakartaDateKey(
  date: Date = new Date(),
  timeZone: string = JAKARTA_TIMEZONE,
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";

  return `${year}-${month}-${day}`;
}

export function getJakartaMonthKey(
  date: Date = new Date(),
  timeZone: string = JAKARTA_TIMEZONE,
): string {
  return getJakartaDateKey(date, timeZone).slice(0, 7);
}

export function getBudgetPeriodStartKey(
  period: string | null | undefined,
  referenceDate: Date = new Date(),
  timeZone: string = JAKARTA_TIMEZONE,
): string {
  const todayKey = getJakartaDateKey(referenceDate, timeZone);
  const [yStr, mStr, dStr] = todayKey.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);

  switch ((period ?? "monthly").toLowerCase()) {
    case "daily":
      return todayKey;
    case "weekly": {
      const utcDate = new Date(Date.UTC(year, month - 1, day));
      const dayOfWeek = utcDate.getUTCDay(); // 0 = Minggu, 1 = Senin
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      utcDate.setUTCDate(utcDate.getUTCDate() - diffToMonday);
      const wy = utcDate.getUTCFullYear();
      const wm = String(utcDate.getUTCMonth() + 1).padStart(2, "0");
      const wd = String(utcDate.getUTCDate()).padStart(2, "0");
      return `${wy}-${wm}-${wd}`;
    }
    case "yearly":
      return `${year}-01-01`;
    case "monthly":
    default:
      return `${year}-${mStr}-01`;
  }
}

export function isDateKeyInRange(
  dateKey: string,
  startKey: string,
  endKey?: string,
): boolean {
  if (!dateKey) return false;
  if (dateKey < startKey) return false;
  if (endKey && dateKey > endKey) return false;
  return true;
}
