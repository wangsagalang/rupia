import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/lib/env";

/** Klien untuk Client Component (berjalan di browser). */
export function createClient() {
  return createBrowserClient(env.supabaseUrl, env.supabasePublishableKey);
}
