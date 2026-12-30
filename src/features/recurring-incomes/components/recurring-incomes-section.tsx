import { RecurringIncomesManager } from "@/features/recurring-incomes/components/recurring-incomes-manager";
import { RecurringResults } from "@/features/recurring-incomes/components/recurring-results";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/** Hasil yang lebih lama tetap bisa dicari di Riwayat transaksi. */
const RECENT_RESULTS = 31;

export async function RecurringIncomesSection() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) return null;

  const [
    { data: profile },
    { data: schedules },
    { data: accounts },
    { data: goals },
    { data: categories },
    { data: results },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("recurring_incomes")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("accounts")
      .select("id, name, currency")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("saving_goals")
      .select("id, name")
      .eq("user_id", userId)
      .eq("status", "active")
      .order("name", { ascending: true }),
    supabase
      .from("categories")
      .select("id, name")
      .eq("kind", "income")
      .eq("is_archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .not("recurring_income_id", "is", null)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(RECENT_RESULTS),
  ]);

  const todayKey =
    toDateKey(new Date(), profile?.timezone || DEFAULT_TIMEZONE) ??
    new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <RecurringResults
        results={results ?? []}
        todayKey={todayKey}
        defaultCurrency={profile?.currency ?? "IDR"}
      />
      <RecurringIncomesManager
        schedules={schedules ?? []}
        accounts={accounts ?? []}
        goals={goals ?? []}
        categories={categories ?? []}
        todayKey={todayKey}
        defaultCurrency={profile?.currency ?? "IDR"}
      />
    </div>
  );
}
