import { ErrorState } from "@/components/shared/error-state";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { PageHeader } from "@/components/shared/page-header";
import { StatBlock } from "@/components/shared/stat-block";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarClient } from "@/features/calendar/components/calendar-client";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { summarizeMonthlyCashflow } from "@/lib/finance-queries";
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

  const [
    { data: transactions, error: txError },
    { data: accounts, error: accountsError },
    { data: profile, error: profileError },
  ] = await Promise.all([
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

  if (txError || accountsError || profileError) {
    return (
      <ErrorState
        title="Gagal memuat data kalender"
        description="Data transaksi, rekening, atau profil untuk kalender gagal dimuat. Silakan muat ulang halaman."
      />
    );
  }

  const txList = transactions ?? [];
  const accountNames: Record<string, string> = {};
  for (const acc of accounts ?? []) {
    accountNames[acc.id] = acc.name;
  }

  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const now = new Date();
  const today = toDateKey(now, timeZone) ?? "";
  const defaultCurrency = profile?.currency ?? "IDR";
  const monthlyCashflow = summarizeMonthlyCashflow(txList, now);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatBlock
          label="Pemasukan bulan ini"
          value={
            <AmountText
              value={monthlyCashflow.monthlyIncome}
              currency={defaultCurrency}
              tone="income"
              withSign
            />
          }
          sublabel={`Periode ${monthlyCashflow.monthKey}`}
          accent="income"
        />

        <StatBlock
          label="Pengeluaran bulan ini"
          value={
            <AmountText
              value={monthlyCashflow.monthlyExpense}
              currency={defaultCurrency}
              tone="expense"
              withSign={monthlyCashflow.monthlyExpense > 0}
            />
          }
          sublabel={`Periode ${monthlyCashflow.monthKey}`}
          accent="expense"
        />

        <StatBlock
          label="Arus kas bersih bulan ini"
          value={
            <AmountText
              value={monthlyCashflow.monthlyNet}
              currency={defaultCurrency}
              tone="auto"
              withSign
            />
          }
          sublabel={`Tanggal acuan ${today || "-"}`}
          accent="sage"
        />
      </div>

      <CalendarClient
        transactions={txList}
        accountNames={accountNames}
        defaultCurrency={defaultCurrency}
        today={today}
      />
    </div>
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
