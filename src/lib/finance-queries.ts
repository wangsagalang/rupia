import { getJakartaDateKey, getJakartaMonthKey } from "@/lib/date-jakarta";
import { getBudgetWindow } from "@/lib/budget-window";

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

export interface BudgetRecord {
  id: string;
  category_id?: string | null;
  amount: number;
  period?: string | null;
  starts_on?: string | null;
  ends_on?: string | null;
  is_active?: boolean | null;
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

export function resolveAccountInitialBalance(row: AccountBalanceRow): number {
  return (
    toFiniteNumber(row.initial_balance) ?? resolveAccountCurrentBalance(row)
  );
}

export function summarizeAccounts(accounts: AccountBalanceRow[]) {
  const activeAccounts = accounts.filter((acc) => !acc.is_archived);
  const archivedAccounts = accounts.filter((acc) => Boolean(acc.is_archived));

  const totalActiveBalance = activeAccounts.reduce(
    (sum, acc) => sum + resolveAccountCurrentBalance(acc),
    0,
  );

  const totalInitialBalance = activeAccounts.reduce(
    (sum, acc) => sum + resolveAccountInitialBalance(acc),
    0,
  );

  return {
    activeAccounts,
    archivedAccounts,
    totalActiveBalance,
    totalInitialBalance,
  };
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

export function isTransactionInBudget(
  budget: BudgetRecord,
  tx: TransactionRecord,
  referenceDate: Date = new Date(),
  timeZone = "Asia/Jakarta",
): boolean {
  if (tx.type !== "expense") return false;
  if (budget.category_id && tx.category_id !== budget.category_id) return false;

  const todayKey = getJakartaDateKey(referenceDate, timeZone);
  const { startDate, endDate } = getBudgetWindow(budget, todayKey);
  const dateKey =
    (tx.occurred_on ?? "").slice(0, 10) ||
    (tx.created_at ? getJakartaDateKey(new Date(tx.created_at), timeZone) : "");

  return dateKey >= startDate && dateKey < endDate;
}

export function calculateBudgetSpent(
  budget: BudgetRecord,
  transactions: TransactionRecord[],
  referenceDate: Date = new Date(),
  timeZone = "Asia/Jakarta",
): number {
  return transactions
    .filter((tx) => isTransactionInBudget(budget, tx, referenceDate, timeZone))
    .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
}
