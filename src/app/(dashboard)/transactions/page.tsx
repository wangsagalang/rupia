import { ErrorState } from "@/components/shared/error-state";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { RecurringIncomeSync } from "@/features/recurring-incomes/components/recurring-income-sync";
import { RecurringIncomesSection } from "@/features/recurring-incomes/components/recurring-incomes-section";
import { TransactionsClient } from "@/features/transactions/components/transactions-client";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { createClient } from "@/lib/supabase/server";

async function TransactionsContent() {
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) return null;

  const [
    { data: profile, error: profileError },
    { data: accounts, error: accountsError },
    { data: categories, error: categoriesError },
    { data: transactions, error: txError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("accounts")
      .select("*")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("categories")
      .select("*")
      .eq("is_archived", false)
      .order("name", { ascending: true }),
    fetchAllRows((from, to) =>
      supabase
        .from("transactions")
        .select("*")
        .eq("user_id", userId)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    ),
  ]);

  if (profileError || accountsError || categoriesError || txError) {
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
        transactions={transactionList}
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
