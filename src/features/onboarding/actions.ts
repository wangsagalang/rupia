"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { failure, type ActionResult } from "@/lib/action-result";
import { POST_AUTH_PATH } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";
import {
  onboardingSchema,
  type OnboardingValues,
} from "@/lib/validations/onboarding";

export async function completeOnboardingAction(
  rawInput: OnboardingValues,
): Promise<ActionResult> {
  const parsed = onboardingSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Cek lagi isian profilmu.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  const userId =
    !claimsError && typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : null;

  if (!userId) {
    redirect("/login?next=/onboarding");
  }

  const { data: updated, error: updateError } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      life_stage: parsed.data.lifeStage,
      currency: "IDR",
      timezone: parsed.data.timezone,
      onboarded_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .select("id")
    .maybeSingle();

  if (!updated && !updateError) {
    return failure("Profil tidak ditemukan. Coba masuk ulang.");
  }

  if (updateError) {
    console.error(
      "[onboarding] gagal menyimpan profil:",
      updateError.code ?? updateError.message,
    );
    return failure("Profil awal gagal disimpan. Coba lagi.");
  }

  revalidatePath("/onboarding");
  revalidatePath("/overview");
  redirect(POST_AUTH_PATH);
}
