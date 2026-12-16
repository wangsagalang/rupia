import { getJakartaDateKey, getJakartaMonthKey } from "@/lib/date-jakarta";

export interface AccountBalanceRow {
  id: string;
  user_id?: string;
  name?: string;
  type?: string;
  currency?: string | null;
  initial_balance?: number | string | null;
  current_balance?: number | string | null;
  balance?: number | string | null;
  is_archived?: boolean | null;
}

export interface TransactionRecord {
  id?: string;
  account_id?: string | null;
  transfer_account_id?: string | null;
  category_id?: string | null;
  type?: "income" | "expense" | "transfer" | string | null;
  amount: number;
  occurred_on?: string | null;
  created_at?: string | null;
}

function toFiniteNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined) return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

export function resolveAccountCurrentBalance(row: AccountBalanceRow): number {
  return (
    toFiniteNumber(row.current_balance) ??
    toFiniteNumber(row.balance) ??
    toFiniteNumber(row.initial_balance) ??
    0
  );
}

export function summarizeMonthlyCashflow(
  transactions: TransactionRecord[],
  referenceDate: Date = new Date(),
  timeZone = "Asia/Jakarta",
) {
  const currentMonthKey = getJakartaMonthKey(referenceDate, timeZone);
  let monthlyIncome = 0;
  let monthlyExpense = 0;

  for (const tx of transactions) {
    const dateKey =
      (tx.occurred_on ?? "").slice(0, 10) ||
      (tx.created_at
        ? getJakartaDateKey(new Date(tx.created_at), timeZone)
        : "");
    if (!dateKey.startsWith(currentMonthKey)) continue;

    const amt = Number(tx.amount) || 0;
    if (tx.type === "income") {
      monthlyIncome += amt;
    } else if (tx.type === "expense") {
      monthlyExpense += amt;
    }
  }

  return {
    monthKey: currentMonthKey,
    monthlyIncome,
    monthlyExpense,
    monthlyNet: monthlyIncome - monthlyExpense,
  };
}
