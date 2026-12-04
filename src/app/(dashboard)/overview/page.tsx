import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ReceiptText, Wallet } from "lucide-react";
import { Suspense } from "react";
import { AmountText } from "@/components/shared/amount-text";
import { DateText } from "@/components/shared/date-text";
import { EmptyState } from "@/components/shared/empty-state";
import { OverviewSummaryStrip } from "@/components/shared/overview-summary-strip";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { summarizeMonthlyCashflow } from "@/lib/finance-queries";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/db";

export const metadata: Metadata = { title: "Ringkasan" };

type AccountRow = Tables<"accounts">;
type TransactionRow = Tables<"transactions">;

function computeAccountBalances(
  accounts: AccountRow[],
  transactions: TransactionRow[],
) {
  const balances = new Map<string, number>();

  for (const acc of accounts) {
    balances.set(acc.id, Number(acc.initial_balance || 0));
  }

  for (const tx of transactions) {
    const amount = Number(tx.amount || 0);
    if (tx.type === "income") {
      balances.set(tx.account_id, (balances.get(tx.account_id) ?? 0) + amount);
    } else if (tx.type === "expense") {
      balances.set(tx.account_id, (balances.get(tx.account_id) ?? 0) - amount);
    } else if (tx.type === "transfer") {
      balances.set(tx.account_id, (balances.get(tx.account_id) ?? 0) - amount);
      if (tx.transfer_account_id) {
        balances.set(
          tx.transfer_account_id,
          (balances.get(tx.transfer_account_id) ?? 0) + amount,
        );
      }
    }
  }

  return balances;
}

const TX_TYPE_LABELS: Record<TransactionRow["type"], string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer: "Transfer",
};

async function OverviewContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [{ data: profile }, { data: accounts }, { data: transactions }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("display_name, currency")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("accounts")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("transactions")
        .select("*")
        .eq("user_id", userId)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

  const accountList = accounts ?? [];
  const transactionList = transactions ?? [];
  const defaultCurrency = profile?.currency ?? "IDR";

  const activeAccounts = accountList.filter((acc) => !acc.is_archived);
  const balanceMap = computeAccountBalances(accountList, transactionList);

  const totalCurrentBalance = activeAccounts.reduce(
    (sum, acc) => sum + (balanceMap.get(acc.id) ?? 0),
    0,
  );

  const { monthlyIncome, monthlyExpense, monthlyNet } =
    summarizeMonthlyCashflow(transactionList);

  const accountMap = new Map(accountList.map((acc) => [acc.id, acc]));
  const recentTransactions = transactionList.slice(0, 6);

  return (
    <div className="space-y-6">
      <OverviewSummaryStrip
        displayName={profile?.display_name}
        totalActiveBalance={totalCurrentBalance}
        monthlyIncome={monthlyIncome}
        monthlyExpense={monthlyExpense}
        monthlyNet={monthlyNet}
        currency={defaultCurrency}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Saldo rekening</CardTitle>
              <CardDescription>
                Saldo berjalan berdasarkan saldo awal dan riwayat transaksi.
              </CardDescription>
            </div>
            <Link
              href="/accounts"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Kelola
              <ArrowUpRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {activeAccounts.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="Belum ada rekening aktif"
                description="Tambahkan rekening kas, bank, atau dompet digital di menu Rekening."
              />
            ) : (
              <ul className="divide-y divide-border">
                {activeAccounts.map((acc) => (
                  <li
                    key={acc.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {acc.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {acc.currency ?? defaultCurrency}
                      </p>
                    </div>
                    <AmountText
                      value={balanceMap.get(acc.id) ?? 0}
                      currency={acc.currency ?? defaultCurrency}
                      className="text-sm"
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Transaksi terbaru</CardTitle>
              <CardDescription>
                Aktivitas pemasukan, pengeluaran, dan transfer terakhir.
              </CardDescription>
            </div>
            <Link
              href="/transactions"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Semua
              <ArrowUpRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentTransactions.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title="Belum ada transaksi"
                description="Catat transaksi baru di menu Transaksi untuk mulai memantau arus kas."
              />
            ) : (
              <ul className="divide-y divide-border">
                {recentTransactions.map((tx) => {
                  const acc = accountMap.get(tx.account_id);
                  const isIncome = tx.type === "income";
                  const isExpense = tx.type === "expense";
                  const signedAmount = isExpense
                    ? -Math.abs(Number(tx.amount || 0))
                    : Math.abs(Number(tx.amount || 0));

                  return (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-medium text-foreground">
                            {tx.note || TX_TYPE_LABELS[tx.type]}
                          </p>
                          <Badge variant="secondary">
                            {TX_TYPE_LABELS[tx.type]}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          <DateText value={tx.occurred_on} variant="medium" />
                          {acc?.name ? ` · ${acc.name}` : ""}
                        </p>
                      </div>
                      <AmountText
                        value={signedAmount}
                        currency={acc?.currency ?? defaultCurrency}
                        tone={isIncome ? "income" : isExpense ? "expense" : "neutral"}
                        withSign={isIncome || isExpense}
                        className="text-sm"
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Ringkasan"
        description="Pantau posisi saldo rekening dan arus kas keuangan Anda secara ringkas."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <OverviewContent />
      </Suspense>
    </div>
  );
}
