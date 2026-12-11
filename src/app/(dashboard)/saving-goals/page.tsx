import { ErrorState } from "@/components/shared/error-state";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { SavingGoalsOverview } from "@/components/shared/saving-goals-overview";
import { Skeleton } from "@/components/ui/skeleton";
import { SavingGoalsClient } from "@/features/saving-goals/components/saving-goals-client";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Target Tabungan" };

async function SavingGoalsContent() {
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [
    { data: goals, error: goalsError },
    { data: contributions, error: contribError },
    { data: profile, error: profileError },
  ] = await Promise.all([
    supabase
      .from("saving_goals")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    fetchAllRows((from, to) =>
      supabase
        .from("goal_contributions")
        .select("id, goal_id, amount, contributed_on, note")
        .eq("user_id", userId)
        .order("contributed_on", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    ),
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  if (goalsError || contribError || profileError) {
    return (
      <ErrorState
        title="Gagal memuat target tabungan"
        description="Data target tabungan atau riwayat setoran gagal diambil. Coba muat ulang halaman."
      />
    );
  }

  const goalList = goals ?? [];
  const contributionList = contributions ?? [];
  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const today = toDateKey(new Date(), timeZone) ?? "";
  const defaultCurrency = profile?.currency ?? "IDR";

  return (
    <div className="space-y-6">
      <SavingGoalsOverview
        goals={goalList}
        contributions={contributionList}
        defaultCurrency={defaultCurrency}
      />
      <SavingGoalsClient
        goals={goalList}
        contributions={contributionList}
        defaultCurrency={defaultCurrency}
        today={today}
      />
    </div>
  );
}

export default function SavingGoalsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Buku kas"
        title="Target Tabungan"
        description="Tentukan target, catat setoran, dan lihat progresnya."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-md" />}>
        <SavingGoalsContent />
      </Suspense>
    </div>
  );
}
