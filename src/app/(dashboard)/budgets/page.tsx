import type { Metadata } from "next";
import { Suspense } from "react";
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
    { data: budgets },
    { data: categories },
    { data: expenses },
    { data: profile },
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

  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const today = toDateKey(new Date(), timeZone) ?? "";

  return (
    <BudgetsClient
      budgets={budgets ?? []}
      categories={categories ?? []}
      expenses={expenses ?? []}
      defaultCurrency={profile?.currency ?? "IDR"}
      today={today}
    />
  );
}

export default function BudgetsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Anggaran"
        description="Atur batas pengeluaran berkala dan pantau pemakaiannya secara otomatis."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <BudgetsContent />
      </Suspense>
    </div>
  );
}