import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Klien Supabase server + user id dari klaim sesi yang sudah divalidasi. */
export async function getAuthenticatedClient() {
  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId =
    !error && typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : null;
  return { supabase, userId };
}
