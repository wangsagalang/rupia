import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import type { Database } from "@/types/database";

/**
- Klien untuk Server Component, Server Action, dan Route Handler.
- Buat instans baru pada setiap permintaan; jangan disimpan global.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    env.supabaseUrl,
    env.supabasePublishableKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Dipanggil dari Server Component yang tidak boleh menulis cookie.
            // Aman diabaikan: proxy.ts yang menyegarkan dan menulis sesi.
          }
        },
      },
    },
  );
}
