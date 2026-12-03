import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { AiCompanionClient } from "@/features/ai-companion/components/ai-companion-client";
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

  const { data: latestConv } = await supabase
    .from("ai_conversations")
    .select("id")
    .eq("user_id", userId)
    .eq("is_archived", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const messages = latestConv
    ? ((
        await supabase
          .from("ai_messages")
          .select("id, role, content, created_at")
          .eq("conversation_id", latestConv.id)
          .eq("user_id", userId)
          .order("created_at", { ascending: true })
      ).data ?? [])
    : [];

  return (
    <AiCompanionClient
      conversationId={latestConv?.id ?? null}
      initialMessages={messages}
    />
  );
}

export default function AiCompanionPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Asisten AI"
        description="Dapatkan ringkasan kondisi keuangan dan saran praktis berdasarkan catatan Anda."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <AiCompanionContent />
      </Suspense>
    </div>
  );
}
