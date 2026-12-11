import { ErrorState } from "@/components/shared/error-state";
import type { AccountBalanceRow } from "@/lib/finance-queries";
import type { Tables } from "@/types/db";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountsOverviewList } from "@/components/shared/accounts-overview-list";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountsClient } from "@/features/accounts/components/accounts-client";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Rekening" };

async function AccountsContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const [
    { data: accounts, error: accountsError },
    { data: profile, error: profileError },
  ] = await Promise.all([
    supabase
      .from("account_balances")
      .select(
        "account_id, name, type, currency, initial_balance, current_balance, is_archived, created_at",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("currency").eq("id", userId).maybeSingle(),
  ]);

  if (accountsError || profileError) {
    return (
      <ErrorState
        title="Gagal memuat data rekening"
        description="Data rekening atau profil gagal diambil dari server. Coba muat ulang halaman."
      />
    );
  }
  const accountList = (accounts ?? [])
    .filter((account) => Boolean(account.account_id))
    .map((account) => ({
      ...account,
      id: account.account_id as string,
    })) as unknown as (Tables<"accounts"> & Partial<AccountBalanceRow>)[];
  const defaultCurrency = profile?.currency ?? "IDR";

  return (
    <div className="space-y-6">
      <AccountsOverviewList
        accounts={
          accountList as (Tables<"accounts"> & Partial<AccountBalanceRow>)[]
        }
        defaultCurrency={defaultCurrency}
      />
      <AccountsClient
        accounts={
          accountList as (Tables<"accounts"> & Partial<AccountBalanceRow>)[]
        }
        defaultCurrency={defaultCurrency}
      />
    </div>
  );
}

export default function AccountsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Buku kas"
        title="Rekening"
        description="Simpan uangmu di mana saja: tunai, bank, atau e-wallet."
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-md" />}>
        <AccountsContent />
      </Suspense>
    </div>
  );
}
