import { ErrorState } from "@/components/shared/error-state";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BudgetsGoalsOverview } from "@/components/shared/budgets-goals-overview";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { BudgetsClient } from "@/features/budgets/components/budgets-client";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Anggaran" };

async function BudgetsContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [
    { data: budgets, error: budgetsError },
    { data: categories, error: categoriesError },
    { data: expenses, error: expensesError },
    { data: profile, error: profileError },
  ] = await Promise.all([
    supabase
      .from("budgets")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("categories")
      .select("*")
      .eq("kind", "expense")
      .eq("is_archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select("amount, category_id, occurred_on")
      .eq("user_id", userId)
      .eq("type", "expense"),
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  if (budgetsError || categoriesError || expensesError || profileError) {
    return (
      <ErrorState
        title="Gagal memuat data anggaran"
        description="Data anggaran, kategori, atau transaksi gagal dimuat. Coba muat ulang halaman."
      />
    );
  }

  const budgetList = budgets ?? [];
  const categoryList = categories ?? [];
  const expenseList = expenses ?? [];
  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const today = toDateKey(new Date(), timeZone) ?? "";
  const defaultCurrency = profile?.currency ?? "IDR";

  const categoryNamesById = Object.fromEntries(
    categoryList.map((cat) => [cat.id, cat.name]),
  );

  const normalizedExpenseTransactions = expenseList.map((exp, idx) => ({
    id: `exp-${idx}-${exp.occurred_on ?? ""}-${exp.category_id ?? "none"}`,
    type: "expense" as const,
    amount: Number(exp.amount || 0),
    category_id: exp.category_id,
    occurred_on: exp.occurred_on,
  }));

  return (
    <div className="space-y-6">
      <BudgetsGoalsOverview
        budgets={budgetList}
        transactions={normalizedExpenseTransactions}
        categoryNamesById={categoryNamesById}
        defaultCurrency={defaultCurrency}
      />
      <BudgetsClient
        budgets={budgetList}
        categories={categoryList}
        expenses={expenseList}
        defaultCurrency={defaultCurrency}
        today={today}
      />
    </div>
  );
}

export default function BudgetsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Buku kas"
        title="Anggaran"
        description="Pasang batas pengeluaran dan lihat sisa anggaran tanpa hitung manual."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-md" />}>
        <BudgetsContent />
      </Suspense>
    </div>
  );
}
