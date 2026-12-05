import { createClient } from "@/lib/supabase/server";
import { getCurrentMonthRange } from "@/lib/date-utils";

export default async function OverviewPage() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    return null;
  }

  const [{ data: profile }, { data: balances }] = await Promise.all([
    supabase
      .from("profiles")
      .select("currency, timezone, display_name")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("account_balances")
      .select("account_id, name, type, currency, initial_balance, current_balance, is_archived")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
  ]);

  const timeZone = profile?.timezone || "Asia/Jakarta";
  const currency = profile?.currency || "IDR";
  const { startOfMonth, endOfMonth, today } = getCurrentMonthRange(timeZone);
  const currentMonthKey = today.slice(0, 7);

  const [{ data: monthTransactions }, { data: recentTransactions }] = await Promise.all([
    supabase
      .from("transactions")
      .select("amount, type, occurred_on")
      .eq("user_id", userId)
      .gte("occurred_on", startOfMonth)
      .lte("occurred_on", endOfMonth),
    supabase
      .from("transactions")
      .select("id, note, amount, type, occurred_on, account_id, transfer_account_id, category_id")
      .eq("user_id", userId)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const safeBalances = (balances ?? []).filter(
    (acc): acc is NonNullable<typeof acc> & { account_id: string } => Boolean(acc.account_id)
  );
  const activeAccounts = safeBalances.filter((acc) => !acc.is_archived);

  const totalCurrentBalance = activeAccounts.reduce(
    (sum, acc) => sum + Number(acc.current_balance ?? 0),
    0
  );

  let monthlyIncome = 0;
  let monthlyExpense = 0;
  for (const tx of monthTransactions ?? []) {
    const val = Number(tx.amount ?? 0);
    if (tx.type === "income") {
      monthlyIncome += val;
    } else if (tx.type === "expense") {
      monthlyExpense += val;
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Ringkasan</h1>
          <p className="text-sm text-muted-foreground">
            Tanggal acuan: {today} ({timeZone})
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Total Saldo Aktif</p>
          <p className="text-xl font-bold">
            {currency} {totalCurrentBalance.toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {activeAccounts.map((acc) => (
          <div key={acc.account_id} className="rounded-lg border p-4">
            <p className="text-sm font-medium">{acc.name ?? "Rekening"}</p>
            <p className="mt-1 text-lg font-semibold">
              {acc.currency ?? currency} {Number(acc.current_balance ?? 0).toLocaleString("id-ID")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Saldo awal: {acc.currency ?? currency} {Number(acc.initial_balance ?? 0).toLocaleString("id-ID")}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Pemasukan Bulan Ini ({currentMonthKey})</p>
          <p className="mt-1 text-lg font-semibold">
            {currency} {monthlyIncome.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Pengeluaran Bulan Ini ({currentMonthKey})</p>
          <p className="mt-1 text-lg font-semibold">
            {currency} {monthlyExpense.toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      <div className="rounded-lg border p-4">
        <h2 className="mb-3 text-base font-semibold">Transaksi Terbaru</h2>
        <div className="divide-y">
          {(recentTransactions ?? []).map((tx) => (
            <div key={tx.id} className="flex items-center justify-between py-2 text-sm">
              <div>
                <p className="font-medium">{tx.note || tx.type}</p>
                <p className="text-xs text-muted-foreground">{tx.occurred_on}</p>
              </div>
              <p className="font-medium">
                {tx.type === "expense" ? "-" : "+"}
                {Number(tx.amount ?? 0).toLocaleString("id-ID")}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

