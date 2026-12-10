import "server-only";

import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type AuthUserState =
  | { authenticated: false; userId: null; onboarded: false }
  | { authenticated: true; userId: string; onboarded: boolean };

/** Memeriksa klaim sesi aktif serta status onboarding pada tabel profiles. */
export async function getAuthUserState(): Promise<AuthUserState> {
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;

  const sub = typeof claims?.sub === "string" ? claims.sub : null;
  if (!sub) {
    return { authenticated: false, userId: null, onboarded: false };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("onboarded_at")
    .eq("id", sub)
    .maybeSingle();

  if (error) {
    console.error(
      "[auth] gagal memeriksa status onboarding:",
      error.code ?? error.message,
    );
    return { authenticated: true, userId: sub, onboarded: false };
  }

  return {
    authenticated: true,
    userId: sub,
    onboarded: Boolean(profile?.onboarded_at),
  };
}
