import type { Tables } from "@/types/db";

export type DailyTx = Pick<
  Tables<"transactions">,
  "type" | "amount" | "occurred_on"
>;

export type DailyCashflowRow = {
  date: string;
  income: number;
  expense: number;
  net: number;
  count: number;
};

/** Menggeser kunci tanggal YYYY-MM-DD tanpa bergantung pada zona waktu. */
export function shiftDateKey(key: string, deltaDays: number): string {
  const ms = Date.parse(`${key}T00:00:00Z`);
  return new Date(ms + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Arus kas per hari untuk `days` hari terakhir sampai `todayKey`
 * (terbaru lebih dulu). Hari tanpa transaksi tetap muncul. Transfer diabaikan.
 */
export function buildDailyCashflow(
  transactions: DailyTx[],
  todayKey: string,
  days: number,
): DailyCashflowRow[] {
  const rows = new Map<string, DailyCashflowRow>();
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = shiftDateKey(todayKey, -i);
    rows.set(date, { date, income: 0, expense: 0, net: 0, count: 0 });
  }

  for (const tx of transactions) {
    if (tx.type === "transfer") continue;
    const row = rows.get(tx.occurred_on);
    if (!row) continue;
    const amount = Number(tx.amount || 0);
    if (tx.type === "income") row.income += amount;
    else row.expense += amount;
    row.net = row.income - row.expense;
    row.count += 1;
  }

  return Array.from(rows.values()).reverse();
}
