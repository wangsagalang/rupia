"use server";

import { revalidatePath } from "next/cache";
import {
  failure,
  success,
  type ActionResult,
  type ActionFailure,
} from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { generateLinkCode, hashLinkCode } from "@/lib/whatsapp/codes";

export type WhatsAppLinkCodeResult =
  { ok: true; code: string; expiresAt: string } | ActionFailure;

const LINK_CODE_TTL_MS = 15 * 60 * 1_000;

async function getUserId() {
  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId =
    !error && typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : null;
  return { supabase, userId };
}

export async function createWhatsAppLinkCodeAction(): Promise<WhatsAppLinkCodeResult> {
  const { supabase, userId } = await getUserId();
  if (!userId) return failure("Sesimu sudah habis. Masuk lagi, ya.");

  const code = generateLinkCode();
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);

  // Satu kode aktif per pengguna.
  const { error: cleanupError } = await supabase
    .from("whatsapp_link_codes")
    .delete()
    .eq("user_id", userId)
    .is("used_at", null);

  if (cleanupError) {
    console.error(
      "[whatsapp] gagal membersihkan kode lama:",
      cleanupError.code,
    );
  }

  const { error: insertError } = await supabase
    .from("whatsapp_link_codes")
    .insert({
      user_id: userId,
      code_hash: hashLinkCode(code),
      expires_at: expiresAt.toISOString(),
    });

  if (insertError) {
    console.error("[whatsapp] gagal membuat kode tautan:", insertError.code);
    return failure("Kode tautan gagal dibuat. Coba lagi.");
  }

  revalidatePath("/settings");

  return { ok: true, code, expiresAt: expiresAt.toISOString() };
}

export async function unlinkWhatsAppAction(): Promise<ActionResult> {
  const { supabase, userId } = await getUserId();
  if (!userId) return failure("Sesimu sudah habis. Masuk lagi, ya.");

  const { error } = await supabase
    .from("whatsapp_links")
    .delete()
    .eq("user_id", userId);

  if (error) {
    console.error("[whatsapp] gagal memutus tautan:", error.code);
    return failure("Tautan WhatsApp gagal diputus. Coba lagi.");
  }

  revalidatePath("/settings");
  return success("Tautan WhatsApp diputus.");
}
