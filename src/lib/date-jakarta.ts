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
