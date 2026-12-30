import { ErrorState } from "@/components/shared/error-state";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { RecurringIncomeSync } from "@/features/recurring-incomes/components/recurring-income-sync";
import { RecurringIncomesSection } from "@/features/recurring-incomes/components/recurring-incomes-section";
import { TransactionsClient } from "@/features/transactions/components/transactions-client";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Transaksi" };

async function TransactionsContent() {
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) return null;

  const [
    profileResult,
    accountsResult,
    categoriesResult,
    transactionsResult,
    totalsResult,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
    // Termasuk yang diarsipkan: riwayatnya tetap butuh nama aslinya.
    supabase
      .from("accounts")
      .select("*")
      .eq("user_id", userId)
      .order("name", { ascending: true }),
    supabase.from("categories").select("*").order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(0, 999),
    supabase.rpc("get_transaction_totals").single(),
  ]);

  const { data: profile, error: profileError } = profileResult;
  const { data: accounts, error: accountsError } = accountsResult;
  const { data: categories, error: categoriesError } = categoriesResult;
  const { data: transactions, error: txError } = transactionsResult;
  const { data: totals, error: totalsError } = totalsResult;

  if (
    profileError ||
    accountsError ||
    categoriesError ||
    txError ||
    totalsError
  ) {
    return (
      <ErrorState
        title="Gagal memuat data transaksi"
        description="Transaksi, rekening, atau kategori gagal dimuat. Coba muat ulang halaman."
      />
    );
  }

  const accountList = accounts ?? [];
  const categoryList = categories ?? [];
  const transactionList = transactions ?? [];
  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const today = toDateKey(new Date(), timeZone) ?? "";
  const defaultCurrency = profile?.currency ?? "IDR";

  return (
    <div className="space-y-6">
      <TransactionsClient
        accounts={accountList}
        categories={categoryList}
        initialTransactions={transactionList}
        transactionCount={transactionsResult.count ?? transactionList.length}
        totals={{
          income: Number(totals?.total_income ?? 0),
          expense: Number(totals?.total_expense ?? 0),
        }}
        defaultCurrency={defaultCurrency}
        today={today}
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-md" />}>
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
        eyebrow="Buku kas"
        title="Transaksi"
        description="Catat pemasukan, pengeluaran, dan transfer antar rekening."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-md" />}>
        <TransactionsContent />
      </Suspense>
    </div>
  );
}
