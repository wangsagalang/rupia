import type { Metadata } from "next";
import { FileSpreadsheet } from "lucide-react";
import { Suspense } from "react";
import { CurrencyDisplay } from "@/components/shared/currency-display";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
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

  const [{ data: profile }, { data: accounts }, { data: transactions }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("currency")
        .eq("id", userId)
        .maybeSingle(),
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
  const accountList = accounts ?? [];
  const txList = transactions ?? [];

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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
            <CardDescription>Total transfer antar-rekening</CardDescription>
            <CardTitle className="font-heading text-2xl">
              <CurrencyDisplay
                amount={totalTransfer}
                currency={defaultCurrency}
                size="lg"
                tone="neutral"
              />
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Jumlah transaksi tercatat</CardDescription>
            <CardTitle className="font-heading text-2xl">
              {txList.length} transaksi
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="font-heading">
              Ringkasan posisi saldo per rekening
            </CardTitle>
            <CardDescription>
              Reconciliasi saldo awal, mutasi transaksi, dan status arsip setiap
              rekening.
            </CardDescription>
          </div>
          <ExportReportsButton
            accounts={exportAccounts}
            transactions={exportTransactions}
          />
        </CardHeader>
        <CardContent>
          {accountList.length === 0 ? (
            <EmptyState
              icon={FileSpreadsheet}
              title="Belum ada data rekening"
              description="Tambahkan rekening dan catat transaksi terlebih dahulu untuk menyusun laporan."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-xs text-muted-foreground">
                    <th className="py-2.5 pr-4 font-medium">Rekening</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 text-right font-medium">
                      Saldo Awal
                    </th>
                    <th className="py-2.5 pl-4 text-right font-medium">
                      Saldo Akhir
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {accountList.map((acc) => (
                    <tr key={acc.id}>
                      <td className="py-3 pr-4 font-medium">{acc.name}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={acc.is_archived ? "outline" : "secondary"}
                        >
                          {acc.is_archived ? "Diarsipkan" : "Aktif"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <CurrencyDisplay
                          amount={Number(acc.initial_balance || 0)}
                          currency={acc.currency}
                          size="sm"
                          tone="neutral"
                        />
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <CurrencyDisplay
                          amount={balanceByAccount.get(acc.id) ?? 0}
                          currency={acc.currency}
                          size="sm"
                          tone="auto"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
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
        description="Rekapitulasi arus kas dan posisi saldo akhir seluruh rekening Anda."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <ReportsContent />
      </Suspense>
    </div>
  );
}
