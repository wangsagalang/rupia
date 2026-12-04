import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TransactionsFeedSection } from "@/components/shared/transactions-feed-section";
import { Skeleton } from "@/components/ui/skeleton";
import { TransactionsClient } from "@/features/transactions/components/transactions-client";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Transaksi" };

async function TransactionsContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [
    { data: accounts },
    { data: categories },
    { data: transactions },
    { data: profile },
  ] = await Promise.all([
    supabase
      .from("accounts")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("categories")
      .select("*")
      .eq("is_archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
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
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <div className="space-y-6">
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
