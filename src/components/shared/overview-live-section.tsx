import { OverviewSummaryStrip } from "@/components/shared/overview-summary-strip";
import {
  summarizeAccounts,
  summarizeMonthlyCashflow,
  type AccountBalanceRow,
  type TransactionRecord,
} from "@/lib/finance-queries";

interface OverviewLiveSectionProps {
  displayName?: string | null;
  accounts: AccountBalanceRow[];
  transactions: TransactionRecord[];
  currency?: string;
}

export function OverviewLiveSection({
  displayName,
  accounts,
  transactions,
  currency = "IDR",
}: OverviewLiveSectionProps) {
  const { totalActiveBalance } = summarizeAccounts(accounts);
  const { monthlyIncome, monthlyExpense, monthlyNet } =
    summarizeMonthlyCashflow(transactions);

  return (
    <OverviewSummaryStrip
      displayName={displayName}
      totalActiveBalance={totalActiveBalance}
      monthlyIncome={monthlyIncome}
      monthlyExpense={monthlyExpense}
      monthlyNet={monthlyNet}
      currency={currency}
    />
  );
}
