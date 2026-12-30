import { ErrorState } from "@/components/shared/error-state";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatBlock } from "@/components/shared/stat-block";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AiCompanionClient } from "@/features/ai-companion/components/ai-companion-client";
import { AI_COMPANION_ENABLED, DEFAULT_TIMEZONE } from "@/lib/constants";
import { summarizeMonthlyCashflow } from "@/lib/finance-queries";
import { toDateKey } from "@/lib/format";
import { fetchAllRows } from "@/lib/supabase/paginate";
import { daysAgoKey } from "@/lib/date-utils";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Asisten AI" };

async function AiCompanionContent() {
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const thirtyOneDaysAgoKey = daysAgoKey(31);

  const [
    { data: latestConv, error: convError },
    { data: accounts, error: accountsError },
    { data: transactions, error: txError },
    { data: profile, error: profileError },
  ] = await Promise.all([
    supabase
      .from("ai_conversations")
      .select("id, created_at")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("account_balances")
      .select("account_id, name, current_balance, is_archived")
      .eq("user_id", userId),
    fetchAllRows((from, to) =>
      supabase
        .from("transactions")
        .select(
          "id, account_id, transfer_account_id, type, amount, occurred_on",
        )
        .eq("user_id", userId)
        .gte("occurred_on", thirtyOneDaysAgoKey)
        .order("occurred_on", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    ),
    supabase
      .from("profiles")
      .select("currency, timezone")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  if (convError || accountsError || txError || profileError) {
    return (
      <ErrorState
        title="Gagal memuat asisten keuangan"
        description="Percakapan, rekening, atau transaksi gagal dimuat. Coba muat ulang halaman."
      />
    );
  }

  const timeZone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const todayKey =
    toDateKey(new Date(), timeZone) ?? new Date().toISOString().slice(0, 10);
  const latestConvDateKey = latestConv?.created_at
    ? toDateKey(latestConv.created_at, timeZone)
    : null;
  const activeConv =
    latestConv && latestConvDateKey === todayKey ? latestConv : null;

  const messages = activeConv
    ? ((
        await supabase
          .from("ai_messages")
          .select("id, role, content, created_at")
          .eq("conversation_id", activeConv.id)
          .eq("user_id", userId)
          .order("created_at", { ascending: true })
      ).data ?? [])
    : [];

  const defaultCurrency = profile?.currency ?? "IDR";
  const accountList = (accounts ?? []).filter((account) =>
    Boolean(account.account_id),
  );
  const txList = transactions ?? [];

  const activeAccounts = accountList.filter((a) => !a.is_archived);
  const totalBalance = activeAccounts.reduce(
    (sum, acc) => sum + (Number(acc.current_balance) || 0),
    0,
  );
  const monthlyCashflow = summarizeMonthlyCashflow(
    txList,
    new Date(),
    timeZone,
  );

  const { data: goals } = await supabase
    .from("saving_goals")
    .select("id, created_at")
    .eq("user_id", userId)
    .eq("status", "active");

  const income = txList
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const expense = txList
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatBlock
          label="Total saldo rekening aktif"
          value={
            <AmountText
              value={totalBalance}
              currency={defaultCurrency}
              tone="auto"
            />
          }
          sublabel={`${activeAccounts.length} rekening aktif`}
          accent="forest"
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
          sublabel={`Periode ${monthlyCashflow.monthKey}`}
          accent="sage"
        />

        <StatBlock
          label="Konteks percakapan"
          value={`${messages.length} pesan`}
          sublabel={
            latestConv ? "Sesi aktif tersimpan" : "Sesi baru siap dimulai"
          }
          accent="forest"
        />
      </div>

      <AiCompanionClient
        conversationId={activeConv?.id ?? null}
        initialMessages={messages}
        summary={{
          income,
          expense,
          accountCount: activeAccounts.length,
          goalCount: (goals ?? []).length,
          currency: defaultCurrency,
        }}
      />
    </div>
  );
}

export default function AiCompanionPage() {
  if (!AI_COMPANION_ENABLED) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Lainnya" title="Asisten" />
        <EmptyState
          title="Asisten ditutup sementara"
          description="Catatan keuanganmu tetap aman. Sementara ini, lihat pola pengeluaranmu di Analitik."
          action={
            <Link href="/analytics" className={buttonVariants()}>
              Buka Analitik
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Lainnya"
        title="Asisten"
        description="Tanya soal uangmu dan dapat jawaban dari catatan yang sudah kamu buat."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-md" />}>
        <AiCompanionContent />
      </Suspense>
    </div>
  );
}
