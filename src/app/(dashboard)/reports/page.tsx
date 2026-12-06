import { ErrorState } from "@/components/shared/error-state";
import type { Metadata } from "next";
import { FileSpreadsheet } from "lucide-react";
import { Suspense } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatBlock } from "@/components/shared/stat-block";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ExportReportsButton,
  type ExportAccountSummary,
  type ExportTransactionRow,
} from "@/features/reports/components/export-reports-button";
import { summarizeMonthlyCashflow } from "@/lib/finance-queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Laporan" };

const TYPE_LABELS: Record<string, string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer: "Transfer",
};

async function ReportsContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [
    { data: profile, error: profileError },
    { data: accounts, error: accountsError },
    { data: transactions, error: txError },
  ] = await Promise.all([
    supabase.from("profiles").select("currency").eq("id", userId).maybeSingle(),
    supabase
      .from("accounts")
      .select("id, name, type, currency, initial_balance, is_archived")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("transactions")
      .select(
        "id, account_id, transfer_account_id, type, amount, occurred_on, note",
      )
      .eq("user_id", userId)
      .order("occurred_on", { ascending: false }),
  ]);

  const defaultCurrency = profile?.currency ?? "IDR";
  if (profileError || accountsError || txError) {
    return (
      <ErrorState
        title="Gagal memuat data laporan"
        description="Data laporan, rekening, atau transaksi gagal diambil. Silakan muat ulang halaman."
      />
    );
  }

  const accountList = accounts ?? [];
  const txList = transactions ?? [];
  const monthlyCashflow = summarizeMonthlyCashflow(txList);

  const totalIncome = txList
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const totalExpense = txList
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const totalTransfer = txList
    .filter((t) => t.type === "transfer")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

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

  const accountNameMap = new Map(accountList.map((a) => [a.id, a.name]));

  const exportAccounts: ExportAccountSummary[] = accountList.map((acc) => ({
    name: acc.name,
    status: acc.is_archived ? "Diarsipkan" : "Aktif",
    currency: acc.currency,
    initialBalance: Number(acc.initial_balance || 0),
    currentBalance: balanceByAccount.get(acc.id) ?? 0,
  }));

  const exportTransactions: ExportTransactionRow[] = txList.map((tx) => ({
    occurredOn: tx.occurred_on,
    type: TYPE_LABELS[tx.type] ?? tx.type,
    accountName: accountNameMap.get(tx.account_id) ?? "Rekening",
    transferAccountName: tx.transfer_account_id
      ? (accountNameMap.get(tx.transfer_account_id) ?? "")
      : "",
    amount: Number(tx.amount || 0),
    note: tx.note ?? "",
  }));

  const netFlow = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0
      ? Math.max(0, Math.round((netFlow / totalIncome) * 100))
      : 0;
  const activeCount = (accounts ?? []).filter((a) => !a.is_archived).length;
  const topAccount =
    (accounts ?? [])
      .map((a) => ({
        name: a.name,
        balance: balanceByAccount?.get(a.id) ?? Number(a.initial_balance ?? 0),
      }))
      .sort((a, b) => b.balance - a.balance)[0] ?? null;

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
          sublabel={`Periode ${monthlyCashflow.monthKey}`}
          accent="sage"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
            Rekap Keseluruhan
          </h2>
          <p className="text-xs text-muted-foreground">
            Total akumulasi transaksi dan saldo berjalan per rekening.
          </p>
        </div>
        <ExportReportsButton
          accounts={exportAccounts}
          transactions={exportTransactions}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Akumulasi pemasukan</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalIncome}
                currency={defaultCurrency}
                size="lg"
                tone="income"
              />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Akumulasi pengeluaran</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalExpense}
                currency={defaultCurrency}
                size="lg"
                tone="expense"
              />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Akumulasi transfer</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalTransfer}
                currency={defaultCurrency}
                size="lg"
              />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ringkasan saldo rekening</CardTitle>
          <CardDescription>
            Perbandingan saldo awal dan saldo akhir seluruh rekening.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {exportAccounts.length === 0 ? (
            <EmptyState
              icon={FileSpreadsheet}
              title="Belum ada rekening"
              description="Tambahkan rekening terlebih dahulu untuk melihat laporan saldo."
            />
          ) : (
            <div className="divide-y divide-border">
              {exportAccounts.map((acc, idx) => (
                <div
                  key={`${acc.name}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground">
                        {acc.name}
                      </p>
                      <Badge variant="secondary">{acc.status}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Saldo awal:{" "}
                      <CurrencyDisplay
                        amount={acc.initialBalance}
                        currency={acc.currency ?? defaultCurrency}
                      />
                    </p>
                  </div>
                  <AmountText
                    value={acc.currentBalance}
                    currency={acc.currency ?? defaultCurrency}
                    tone="auto"
                    className="text-sm sm:text-base"
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <Card className="xl:col-span-4">
        <CardHeader>
          <CardTitle className="font-heading">Key insights</CardTitle>
          <CardDescription>Ringkasan periode tercatat.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Arus kas bersih</span>
            <CurrencyDisplay
              amount={netFlow}
              currency={defaultCurrency}
              size="sm"
              tone="auto"
              signed
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Savings rate</span>
            <span className="font-medium">{savingsRate}%</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Rekening aktif</span>
            <span className="font-medium">
              {activeCount} dari {accountList.length}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Saldo terbesar</span>
            <span className="font-medium">
              {topAccount ? topAccount.name : "Belum ada data"}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan"
        description="Pantau akumulasi arus kas, saldo rekening, dan unduh rekap laporan Anda."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <ReportsContent />
      </Suspense>
    </div>
  );
}
