import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Lewati berkas statis dan gambar.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|api/whatsapp/webhook|api/cron/recurring|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
