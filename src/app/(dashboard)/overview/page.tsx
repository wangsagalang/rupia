import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ReceiptText, Wallet } from "lucide-react";
import { Suspense } from "react";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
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

  const totalIncome = transactionList
    .filter((tx) => tx.type === "income")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const totalExpense = transactionList
    .filter((tx) => tx.type === "expense")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const accountMap = new Map(accountList.map((acc) => [acc.id, acc]));
  const recentTransactions = transactionList.slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total saldo aktif</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalCurrentBalance}
                currency={defaultCurrency}
                size="lg"
                tone="auto"
              />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total pemasukan</CardDescription>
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
            <CardDescription>Total pengeluaran</CardDescription>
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
            <CardDescription>Arus kas bersih</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalIncome - totalExpense}
                currency={defaultCurrency}
                size="lg"
                tone="auto"
                signed
              />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="font-heading">Saldo rekening</CardTitle>
              <CardDescription>
                Saldo berjalan berdasarkan saldo awal dan riwayat transaksi.
              </CardDescription>
            </div>
            <Link
              href="/accounts"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Kelola
              <ArrowUpRight className="ml-1 size-4" />
            </Link>
          </CardHeader>
          <CardContent>
            {activeAccounts.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="Belum ada rekening aktif"
                description="Tambahkan rekening pertama Anda untuk melihat rincian saldo."
              />
            ) : (
              <ul className="divide-y">
                {activeAccounts.map((acc) => (
                  <li
                    key={acc.id}
                    className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="font-medium">{acc.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {acc.currency}
                      </p>
                    </div>
                    <CurrencyDisplay
                      amount={balanceMap.get(acc.id) ?? 0}
                      currency={acc.currency}
                      tone="auto"
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="font-heading">Transaksi terbaru</CardTitle>
              <CardDescription>
                Aktivitas pemasukan, pengeluaran, dan transfer terakhir.
              </CardDescription>
            </div>
            <Link
              href="/transactions"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Semua
              <ArrowUpRight className="ml-1 size-4" />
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
              <ul className="divide-y">
                {recentTransactions.map((tx) => {
                  const sourceAcc = accountMap.get(tx.account_id);
                  const signedAmount =
                    tx.type === "income"
                      ? Number(tx.amount)
                      : tx.type === "expense"
                        ? -Number(tx.amount)
                        : Number(tx.amount);

                  return (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {tx.note || TX_TYPE_LABELS[tx.type]}
                          </span>
                          <Badge variant="secondary">
                            {TX_TYPE_LABELS[tx.type]}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {tx.occurred_on} · {sourceAcc?.name ?? "Rekening"}
                        </p>
                      </div>
                      <CurrencyDisplay
                        amount={signedAmount}
                        currency={sourceAcc?.currency ?? defaultCurrency}
                        tone={tx.type === "transfer" ? "neutral" : "auto"}
                        signed={tx.type !== "transfer"}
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
