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
import { POST_AUTH_PATH, safeNextPath } from "@/lib/auth/redirects";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
} from "@/lib/validations/auth";

/** Jika berhasil, pengguna diarahkan; fungsi hanya mengembalikan kegagalan. */
export async function signInAction(
  input: unknown,
  next?: string,
): Promise<ActionFailure> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: normalizeEmail(parsed.data.email),
    password: parsed.data.password,
  });

  if (error) {
    if (isRateLimited(error)) return failure(MESSAGES.rateLimited);
    if (error.code === "email_not_confirmed") {
      return failure(MESSAGES.emailNotConfirmed, {
        code: "email_not_confirmed",
      });
    }
    return failure(MESSAGES.invalidCredentials);
  }

  redirect(safeNextPath(next));
}

export async function signUpAction(input: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: normalizeEmail(parsed.data.email),
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${env.appUrl.replace(/\/$/, "")}/auth/confirm?next=/onboarding`,
    },
  });

  if (error) {
    if (isRateLimited(error)) return failure(MESSAGES.rateLimited);
    if (error.code === "weak_password") {
      return failure(MESSAGES.weakPassword, {
        fieldErrors: { password: [MESSAGES.weakPassword] },
      });
    }
    // Jawaban sama dengan pendaftaran baru: tidak membocorkan keberadaan akun.
    if (error.code === "user_already_exists") {
      return success(MESSAGES.checkEmail);
    }
    console.error("[auth] signUp gagal:", error.code ?? error.status);
    return failure(MESSAGES.generic);
  }

  // Konfirmasi email dimatikan: sesi langsung aktif.
  if (data.session) redirect(POST_AUTH_PATH);

  return success(MESSAGES.checkEmail);
}

export async function resendConfirmationAction(
  input: unknown,
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: normalizeEmail(parsed.data.email),
    options: {
      emailRedirectTo: `${env.appUrl.replace(/\/$/, "")}/auth/confirm?next=/onboarding`,
    },
  });

  if (error) {
    if (isRateLimited(error)) return failure(MESSAGES.rateLimited);
    console.error("[auth] resend gagal:", error.code ?? error.status);
    return failure(MESSAGES.generic);
  }
  return success(MESSAGES.resendSent);
}

/** Keluar hanya dari perangkat ini (scope "local"). */
export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("[auth] signOut gagal:", error.code ?? error.status);
  redirect("/login");
}
