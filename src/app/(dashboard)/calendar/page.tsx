import { ErrorState } from "@/components/shared/error-state";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { PageHeader } from "@/components/shared/page-header";
import { StatBlock } from "@/components/shared/stat-block";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarClient } from "@/features/calendar/components/calendar-client";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { summarizeMonthlyCashflow } from "@/lib/finance-queries";
import { getTodayKey } from "@/lib/date-utils";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { monthRange, parseMonthKey } from "@/lib/month-key";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Kalender Keuangan" };

type CalendarSearchParams = Promise<{ bulan?: string | string[] }>;

async function CalendarContent({
  searchParams,
}: {
  searchParams: CalendarSearchParams;
}) {
  await connection();
  const { bulan } = await searchParams;
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  // Bulan berjalan mengikuti zona waktu profil, jadi profil dimuat lebih dulu.
  const [
    { data: accounts, error: accountsError },
    { data: profile, error: profileError },
  ] = await Promise.all([
    supabase.from("accounts").select("id, name").eq("user_id", userId),
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const now = new Date();
  const today = getTodayKey(timeZone);
  const currentMonthKey = today.slice(0, 7);
  const monthKey = parseMonthKey(bulan, currentMonthKey);

  const loadMonth = (key: string) => {
    const { from: firstDay, to: lastDay } = monthRange(key);
    return fetchAllRows((from, to) =>
      supabase
        .from("transactions")
        .select("id, type, amount, occurred_on, note, account_id")
        .eq("user_id", userId)
        .gte("occurred_on", firstDay)
        .lte("occurred_on", lastDay)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    );
  };
  // Hanya bulan yang dibuka, supaya riwayat lama selalu lengkap dan halaman
  // tetap ringan. Kartu di atas selalu memakai bulan berjalan.
  const viewedMonth = loadMonth(monthKey);
  const [
    { data: transactions, error: txError },
    { data: currentMonthTransactions, error: currentMonthError },
  ] = await Promise.all([
    viewedMonth,
    monthKey === currentMonthKey ? viewedMonth : loadMonth(currentMonthKey),
  ]);

  if (txError || currentMonthError || accountsError || profileError) {
    return (
      <ErrorState
        title="Gagal memuat data kalender"
        description="Data transaksi, rekening, atau profil gagal dimuat. Coba muat ulang halaman."
      />
    );
  }

  const txList = transactions ?? [];
  const accountNames: Record<string, string> = {};
  for (const acc of accounts ?? []) {
    accountNames[acc.id] = acc.name;
  }

  const defaultCurrency = profile?.currency ?? "IDR";
  const monthlyCashflow = summarizeMonthlyCashflow(
    currentMonthTransactions ?? [],
    now,
    timeZone,
  );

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
        monthKey={monthKey}
        transactions={txList}
        accountNames={accountNames}
        defaultCurrency={defaultCurrency}
        today={today}
      />
    </div>
  );
}

export default function CalendarPage({
  searchParams,
}: {
  searchParams: CalendarSearchParams;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analitik"
        title="Kalender Keuangan"
        description="Lihat transaksi dan tagihan per tanggal di kalender."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-md" />}>
        <CalendarContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
