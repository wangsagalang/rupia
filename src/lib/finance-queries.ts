import {
  getBudgetPeriodStartKey,
  getJakartaDateKey,
  getJakartaMonthKey,
  isDateKeyInRange,
} from "@/lib/date-jakarta";

export interface AccountBalanceRow {
  id: string;
  user_id?: string;
  name?: string;
  type?: string;
  currency?: string | null;
  initial_balance?: number | null;
  current_balance?: number | null;
  balance?: number | null;
  is_archived?: boolean | null;
}

export interface TransactionRecord {
  id: string;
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
  is_active?: boolean | null;
}

export function resolveAccountCurrentBalance(row: AccountBalanceRow): number {
  if (
    typeof row.current_balance === "number" &&
    Number.isFinite(row.current_balance)
  ) {
    return row.current_balance;
  }
  if (typeof row.balance === "number" && Number.isFinite(row.balance)) {
    return row.balance;
  }
  if (
    typeof row.initial_balance === "number" &&
    Number.isFinite(row.initial_balance)
  ) {
    return row.initial_balance;
  }
  return 0;
}

export function resolveAccountInitialBalance(row: AccountBalanceRow): number {
  if (
    typeof row.initial_balance === "number" &&
    Number.isFinite(row.initial_balance)
  ) {
    return row.initial_balance;
  }
  return resolveAccountCurrentBalance(row);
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
) {
  const currentMonthKey = getJakartaMonthKey(referenceDate);
  let monthlyIncome = 0;
  let monthlyExpense = 0;

  for (const tx of transactions) {
    const dateKey =
      (tx.occurred_on ?? "").slice(0, 10) ||
      (tx.created_at ? getJakartaDateKey(new Date(tx.created_at)) : "");
    if (!dateKey.startsWith(currentMonthKey)) continue;

    const amt = Number.isFinite(tx.amount) ? Number(tx.amount) : 0;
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

export function calculateBudgetSpent(
  budget: BudgetRecord,
  transactions: TransactionRecord[],
  referenceDate: Date = new Date(),
): number {
  const startKey = getBudgetPeriodStartKey(budget.period, referenceDate);
  const endKey = getJakartaDateKey(referenceDate);

  let spent = 0;
  for (const tx of transactions) {
    if (tx.type !== "expense") continue;
    if (budget.category_id && tx.category_id !== budget.category_id) continue;

    const dateKey =
      (tx.occurred_on ?? "").slice(0, 10) ||
      (tx.created_at ? getJakartaDateKey(new Date(tx.created_at)) : "");
    if (!isDateKeyInRange(dateKey, startKey, endKey)) continue;

    spent += Number.isFinite(tx.amount) ? Number(tx.amount) : 0;
  }

  return spent;
}
