import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarClient } from "@/features/calendar/components/calendar-client";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { toDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Kalender Keuangan" };

async function CalendarContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [{ data: transactions }, { data: accounts }, { data: profile }] =
    await Promise.all([
      supabase
        .from("transactions")
        .select("id, type, amount, occurred_on, note, account_id")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase.from("accounts").select("id, name").eq("user_id", userId),
      supabase
        .from("profiles")
        .select("currency, timezone")
        .eq("id", userId)
        .maybeSingle(),
    ]);

  const accountNames: Record<string, string> = {};
  for (const acc of accounts ?? []) {
    accountNames[acc.id] = acc.name;
  }

  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const today = toDateKey(new Date(), timeZone) ?? "";

  return (
    <CalendarClient
      transactions={transactions ?? []}
      accountNames={accountNames}
      defaultCurrency={profile?.currency ?? "IDR"}
      today={today}
    />
  );
}

export default function CalendarPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Kalender Keuangan"
        description="Lihat sebaran pemasukan dan pengeluaran harian dalam tampilan kalender."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <CalendarContent />
      </Suspense>
    </div>
  );
}