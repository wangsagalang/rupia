import { ErrorState } from "@/components/shared/error-state";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { PageHeader } from "@/components/shared/page-header";
import { StatBlock } from "@/components/shared/stat-block";
import { Skeleton } from "@/components/ui/skeleton";
import { AiCompanionClient } from "@/features/ai-companion/components/ai-companion-client";
import { DEFAULT_TIMEZONE } from "@/lib/constants";
import { summarizeMonthlyCashflow } from "@/lib/finance-queries";
import { toDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Asisten AI" };

async function AiCompanionContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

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
      .from("accounts")
      .select("id, name, initial_balance, is_archived")
      .eq("user_id", userId),
    supabase
      .from("transactions")
      .select("id, account_id, transfer_account_id, type, amount, occurred_on")
      .eq("user_id", userId),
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
  const accountList = accounts ?? [];
  const txList = transactions ?? [];

  const balanceByAccount = new Map<string, number>();
  for (const acc of accountList) {
    balanceByAccount.set(acc.id, Number(acc.initial_balance || 0));
  }
  for (const tx of txList) {
    const amt = Number(tx.amount || 0);
    if (tx.type === "income") {
      balanceByAccount.set(
        tx.account_id,
        (balanceByAccount.get(tx.account_id) ?? 0) + amt,
      );
    } else if (tx.type === "expense") {
      balanceByAccount.set(
        tx.account_id,
        (balanceByAccount.get(tx.account_id) ?? 0) - amt,
      );
    } else if (tx.type === "transfer") {
      balanceByAccount.set(
        tx.account_id,
        (balanceByAccount.get(tx.account_id) ?? 0) - amt,
      );
      if (tx.transfer_account_id) {
        balanceByAccount.set(
          tx.transfer_account_id,
          (balanceByAccount.get(tx.transfer_account_id) ?? 0) + amt,
        );
      }
    }
  }

  const activeAccounts = accountList.filter((a) => !a.is_archived);
  const totalBalance = activeAccounts.reduce(
    (sum, acc) => sum + (balanceByAccount.get(acc.id) ?? 0),
    0,
  );
  const monthlyCashflow = summarizeMonthlyCashflow(txList);

  const [{ data: txs }, { data: goals }] = await Promise.all([
    supabase.from("transactions").select("type, amount").eq("user_id", userId),
    supabase
      .from("saving_goals")
      .select("id, created_at")
      .eq("user_id", userId)
      .eq("status", "active"),
  ]);

  const income = (txs ?? [])
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const expense = (txs ?? [])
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
