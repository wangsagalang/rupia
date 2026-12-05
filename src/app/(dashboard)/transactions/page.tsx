import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { RecurringIncomeSync } from "@/features/recurring-incomes/components/recurring-income-sync";
import { RecurringIncomesSection } from "@/features/recurring-incomes/components/recurring-incomes-section";
import { TransactionsClient } from "@/features/transactions/components/transactions-client";
import { TransactionsFeedSection } from "@/features/transactions/components/transactions-feed-section";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

async function TransactionsContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) return null;

  const [
    { data: profile },
    { data: accounts },
    { data: categories },
    { data: transactions },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("accounts")
      .select("id, name, type, currency")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("categories")
      .select("id, name, kind, icon, color")
      .eq("is_archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select("id, account_id, category_id, type, amount, occurred_on, note, created_at")
      .eq("user_id", userId)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  const accountList = accounts ?? [];
  const categoryList = categories ?? [];
  const transactionList = transactions ?? [];
  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const today = toDateKey(new Date(), timeZone) ?? "";
  const defaultCurrency = profile?.currency ?? "IDR";

  const accountNamesById = Object.fromEntries(
    accountList.map((acc) => [acc.id, acc.name]),
  );
  const categoryNamesById = Object.fromEntries(
    categoryList.map((cat) => [cat.id, cat.name]),
  );

  return (
    <div className="space-y-6">
      <TransactionsFeedSection
        transactions={transactionList}
        accountNamesById={accountNamesById}
        categoryNamesById={categoryNamesById}
        defaultCurrency={defaultCurrency}
      />
      <TransactionsClient
        accounts={accountList}
        categories={categoryList}
        transactions={transactionList}
        defaultCurrency={defaultCurrency}
        today={today}
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <RecurringIncomesSection />
      </Suspense>
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <div className="space-y-6">
      <RecurringIncomeSync />
      <PageHeader
        title="Transaksi"
        description="Catat pemasukan, pengeluaran, dan perpindahan saldo antar-rekening."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <TransactionsContent />
      </Suspense>
    </div>
  );
}
