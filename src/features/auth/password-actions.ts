"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  MESSAGES,
  isRateLimited,
  normalizeEmail,
} from "@/features/auth/action-helpers";
import { failure, success, type ActionResult } from "@/lib/action-result";
import { POST_AUTH_PATH } from "@/lib/auth/redirects";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type ResetPasswordInput,
} from "@/lib/validations/auth";

export async function requestPasswordResetAction(
  input: ForgotPasswordInput,
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Cek lagi alamat emailnya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    normalizeEmail(parsed.data.email),
    {
      redirectTo: `${env.appUrl.replace(/\/$/, "")}/auth/confirm?next=/reset-password`,
    },
  );

  if (error) {
    if (isRateLimited(error)) return failure(MESSAGES.rateLimited);
    // Jangan bocorkan detail internal atau status keberadaan akun.
    console.error(
      "[auth] requestPasswordReset gagal:",
      error.code ?? error.status,
    );
  }

  return success(MESSAGES.resetSent);
}

export async function updatePasswordAction(
  input: ResetPasswordInput,
): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Cek lagi kata sandi barunya.", {
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    if (error.code === "same_password") {
      return failure(MESSAGES.samePassword, {
        fieldErrors: { password: [MESSAGES.samePassword] },
      });
    }
    console.error("[auth] updatePassword gagal:", error.code ?? error.status);
    return failure("Kata sandi gagal diperbarui. Coba lagi.");
  }

  revalidatePath(POST_AUTH_PATH);
  redirect(POST_AUTH_PATH);
}
