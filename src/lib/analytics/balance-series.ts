import { shiftDateKey } from "@/lib/analytics/daily";

export type BalanceSpan = "1B" | "3B" | "6B" | "1T";

export interface BalanceSeriesPoint {
  dateKey: string;
  balance: number;
}

export interface BalanceTransaction {
  type: "income" | "expense" | "transfer";
  amount: number | string;
  occurred_on: string;
  account_id: string;
  transfer_account_id: string | null;
}

const SPANS: Record<BalanceSpan, { days: number; steps: number }> = {
  "1B": { days: 30, steps: 30 },
  "3B": { days: 90, steps: 12 },
  "6B": { days: 180, steps: 12 },
  "1T": { days: 365, steps: 12 },
};

/** Pengaruh transaksi pada total rekening yang dihitung. */
function balanceChange(
  tx: BalanceTransaction,
  accountIds: ReadonlySet<string>,
): number {
  const amount = Number(tx.amount) || 0;
  const source = accountIds.has(tx.account_id) ? amount : 0;
  if (tx.type === "income") return source;
  if (tx.type === "expense") return -source;
  const received =
    tx.transfer_account_id && accountIds.has(tx.transfer_account_id)
      ? amount
      : 0;
  return received - source;
}

/**
 * Riwayat saldo, dihitung mundur dari total hari ini. `accountIds` harus berisi
 * rekening yang sama dengan yang dijumlahkan di `currentTotal`: transaksi
 * rekening lain diabaikan, dan transfer ke atau dari rekening lain mengubah
 * total.
 */
export function buildBalanceSeries(
  todayKey: string,
  currentTotal: number,
  transactions: BalanceTransaction[],
  accountIds: ReadonlySet<string>,
): Record<BalanceSpan, BalanceSeriesPoint[]> {
  const changeByDay = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.occurred_on > todayKey) continue;
    changeByDay.set(
      tx.occurred_on,
      (changeByDay.get(tx.occurred_on) ?? 0) + balanceChange(tx, accountIds),
    );
  }

  const balanceAtEndOf = (dateKey: string): number => {
    let balance = currentTotal;
    for (const [day, change] of changeByDay) {
      if (day > dateKey) balance -= change;
    }
    return balance;
  };

  const buildSpan = (span: BalanceSpan): BalanceSeriesPoint[] => {
    const { days, steps } = SPANS[span];
    const startKey = shiftDateKey(todayKey, -(days - 1));
    return Array.from({ length: steps }, (_, step) => {
      const offset =
        steps === days
          ? step
          : Math.min(days - 1, Math.round(((step + 1) * (days - 1)) / steps));
      const dateKey = shiftDateKey(startKey, offset);
      return { dateKey, balance: balanceAtEndOf(dateKey) };
    });
  };

  return {
    "1B": buildSpan("1B"),
    "3B": buildSpan("3B"),
    "6B": buildSpan("6B"),
    "1T": buildSpan("1T"),
  };
}
