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

  const [{ data: accounts }, { data: profile }] = await Promise.all([
    supabase
      .from("accounts")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("currency").eq("id", userId).maybeSingle(),
  ]);

  const accountList = accounts ?? [];
  const defaultCurrency = profile?.currency ?? "IDR";

  return (
    <div className="space-y-6">
      <AccountsOverviewList
        accounts={accountList}
        defaultCurrency={defaultCurrency}
      />
      <AccountsClient
        accounts={accountList}
        defaultCurrency={defaultCurrency}
      />
    </div>
  );
}

export default function AccountsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Rekening"
        description="Kelola dompet tunai, rekening bank, e-wallet, dan sumber dana Anda."
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <AccountsContent />
      </Suspense>
    </div>
  );
}
