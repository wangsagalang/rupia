import { NextResponse, type NextRequest } from "next/server";
import { safeEqualString } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Dipanggil oleh Vercel Cron (atau scheduler lain) sekali sehari.
 * Header Authorization: Bearer ${CRON_SECRET}
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET belum dikonfigurasi." },
      { status: 503 },
    );
  }

  const authorization = request.headers.get("authorization");
  if (
    !authorization ||
    !safeEqualString(authorization, `Bearer ${secret}`)
  ) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc(
      "process_all_due_recurring_incomes",
    );

    if (error) {
      console.error("[cron] recurring gagal:", error.code ?? error.message);
      return NextResponse.json({ error: "Gagal memproses." }, { status: 500 });
    }

    const { data: cleaned, error: cleanupError } = await supabase.rpc(
      "cleanup_whatsapp_data",
    );
    if (cleanupError) {
      console.error(
        "[cron] cleanup WhatsApp gagal:",
        cleanupError.code ?? cleanupError.message,
      );
    }

    return NextResponse.json({
      created: data ?? 0,
      cleaned: cleaned ?? 0,
    });
  } catch (error) {
    console.error("[cron] recurring error:", error);
    return NextResponse.json({ error: "Gagal memproses." }, { status: 500 });
  }
}
