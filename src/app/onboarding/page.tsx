import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard } from "@/features/auth/components/auth-ui";
import { OnboardingForm } from "@/features/onboarding/components/onboarding-form";
import { POST_AUTH_PATH } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";
import { LIFE_STAGE_VALUES } from "@/lib/validations/onboarding";

export const metadata: Metadata = { title: "Onboarding Profil" };

async function OnboardingContent() {
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (!userId) {
    redirect("/login?next=/onboarding");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, life_stage, currency, timezone, onboarded_at")
    .eq("id", userId)
    .maybeSingle();

  if (profile?.onboarded_at) {
    redirect(POST_AUTH_PATH);
  }

  const initialLifeStage =
    profile?.life_stage &&
    (LIFE_STAGE_VALUES as readonly string[]).includes(profile.life_stage)
      ? profile.life_stage
      : "high_school";

  return (
    <OnboardingForm
      defaultValues={{
        displayName: profile?.display_name ?? "",
        lifeStage: initialLifeStage,
        currency: profile?.currency ?? "IDR",
        timezone: profile?.timezone ?? "Asia/Jakarta",
      }}
    />
  );
}

export default function OnboardingPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <Suspense
        fallback={
          <AuthCard
            title="Memuat onboarding"
            description="Memeriksa data profilmu…"
          >
            <div className="h-44 animate-pulse rounded-[1.5rem] bg-muted" />
          </AuthCard>
        }
      >
        <OnboardingContent />
      </Suspense>
    </main>
  );
}
