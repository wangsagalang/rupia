"use server";

import { revalidatePath } from "next/cache";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import {
  updateProfileSettingsSchema,
  type UpdateProfileSettingsValues,
} from "@/lib/validations/settings";

export async function updateProfileSettingsAction(
  rawInput: UpdateProfileSettingsValues,
): Promise<ActionResult> {
  const parsed = updateProfileSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return failure("Periksa kembali pengaturan profil Anda.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId =
    !error && typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : null;

  if (!userId) {
    return failure("Sesi berakhir. Silakan masuk kembali.");
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      life_stage: parsed.data.lifeStage,
      currency: parsed.data.currency,
      timezone: parsed.data.timezone,
    })
    .eq("id", userId);

  if (updateError) {
    console.error(
      "[settings] gagal memperbarui profil:",
      updateError.code ?? updateError.message,
    );
    return failure("Gagal menyimpan pengaturan profil.");
  }

  revalidatePath("/settings");
  revalidatePath("/overview");
  return success("Pengaturan profil berhasil disimpan.");
}
