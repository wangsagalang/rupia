"use server";

import { redirect } from "next/navigation";
import {
  MESSAGES,
  invalidInput,
  isRateLimited,
  normalizeEmail,
} from "@/features/auth/action-helpers";
import {
  failure,
  success,
  type ActionFailure,
  type ActionResult,
} from "@/lib/action-result";
import { POST_AUTH_PATH } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";

/** Jawaban selalu generik agar daftar akun tidak bisa ditebak. */
export async function requestPasswordResetAction(
  input: unknown,
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    normalizeEmail(parsed.data.email),
  );

  if (error) {
    if (isRateLimited(error)) return failure(MESSAGES.rateLimited);
    console.error("[auth] reset gagal:", error.code ?? error.status);
    return failure(MESSAGES.generic);
  }
  return success(MESSAGES.resetSent);
}

/** Dipanggil dari sesi pemulihan. Jika berhasil, pengguna diarahkan. */
export async function updatePasswordAction(
  input: unknown,
): Promise<ActionFailure> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  const supabase = await createClient();

  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData?.claims) return failure(MESSAGES.sessionExpired);

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    if (isRateLimited(error)) return failure(MESSAGES.rateLimited);
    if (error.code === "weak_password") {
      return failure(MESSAGES.weakPassword, {
        fieldErrors: { password: [MESSAGES.weakPassword] },
      });
    }
    if (error.code === "same_password") {
      return failure(MESSAGES.samePassword, {
        fieldErrors: { password: [MESSAGES.samePassword] },
      });
    }
    console.error("[auth] updateUser gagal:", error.code ?? error.status);
    return failure(MESSAGES.generic);
  }

  // Keluarkan sesi di perangkat lain setelah sandi berubah.
  const { error: othersError } = await supabase.auth.signOut({
    scope: "others",
  });
  if (othersError) {
    console.error("[auth] signOut others gagal:", othersError.code);
  }

  redirect(POST_AUTH_PATH);
}
