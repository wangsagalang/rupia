const MONTH_KEY = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/;

/** Bulan dari alamat halaman; nilai yang tidak sah diganti `fallback`. */
export function parseMonthKey(value: unknown, fallback: string): string {
  return typeof value === "string" && MONTH_KEY.test(value) ? value : fallback;
}

export function shiftMonthKey(monthKey: string, months: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1))
    .toISOString()
    .slice(0, 7);
}

export function monthRange(monthKey: string): { from: string; to: string } {
  const [year, month] = monthKey.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${monthKey}-01`, to: `${monthKey}-${lastDay}` };
}
