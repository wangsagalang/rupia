import { NextResponse, type NextRequest } from "next/server";
import { safeEqualString } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";
import { handleWhatsAppMessage } from "@/lib/whatsapp/bot";
import {
  getWhatsAppConfig,
  hasWhatsAppWebhookConfig,
} from "@/lib/whatsapp/env";
import { sendWhatsAppText } from "@/lib/whatsapp/send";
import { verifyWhatsAppSignature } from "@/lib/whatsapp/signature";

type MetaMessage = {
  from?: string;
  id?: string;
  type?: string;
  text?: { body?: string };
};

type MetaWebhookPayload = {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      value?: {
        contacts?: Array<{ profile?: { name?: string } }>;
        messages?: MetaMessage[];
      };
    }>;
  }>;
};

/** Verifikasi webhook dari Meta. */
export async function GET(request: NextRequest) {
  const config = getWhatsAppConfig();
  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (!config.verifyToken) {
    return NextResponse.json(
      { error: "WHATSAPP_VERIFY_TOKEN belum diatur." },
      { status: 503 },
    );
  }

  if (
    mode === "subscribe" &&
    token !== null &&
    safeEqualString(token, config.verifyToken)
  ) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

/** Terima pesan WhatsApp dari Meta. */
export async function POST(request: NextRequest) {
  const config = getWhatsAppConfig();
  if (!hasWhatsAppWebhookConfig(config)) {
    return NextResponse.json(
      { error: "WhatsApp Cloud API belum dikonfigurasi." },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  if (
    !verifyWhatsAppSignature(
      rawBody,
      request.headers.get("x-hub-signature-256"),
      config.appSecret,
    )
  ) {
    return NextResponse.json(
      { error: "Signature tidak valid." },
      { status: 401 },
    );
  }

  let payload: MetaWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as MetaWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Payload bukan JSON." }, { status: 400 });
  }

  if (payload.object !== "whatsapp_business_account") {
    return NextResponse.json({ received: true });
  }

  let failed = false;

  async function markMessageFailed(messageId: string) {
    failed = true;
    try {
      // Hapus log idempotensi supaya Meta mengirim ulang pesan ini.
      await createAdminClient()
        .from("whatsapp_messages")
        .delete()
        .eq("wa_message_id", messageId);
    } catch {
      // Biarkan status 500 memicu retry Meta.
    }
  }

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      const senderName = value?.contacts?.[0]?.profile?.name;

      for (const message of value?.messages ?? []) {
        if (!message.from || !message.id) continue;

        if (message.type !== "text" || !message.text?.body?.trim()) {
          const sent = await sendWhatsAppText(
            message.from,
            "Untuk sekarang aku hanya bisa membaca pesan teks. Coba kirim `makan 25rb` atau `/help`.",
          );
          if (!sent) await markMessageFailed(message.id);
          continue;
        }

        try {
          const reply = await handleWhatsAppMessage({
            from: message.from,
            text: message.text.body,
            messageId: message.id,
            profileName: senderName,
          });

          if (reply) {
            const sent = await sendWhatsAppText(message.from, reply);
            if (!sent) await markMessageFailed(message.id);
          }
        } catch (error) {
          console.error(
            "[whatsapp] gagal memproses pesan:",
            error instanceof Error ? error.message : "unknown",
          );
          await markMessageFailed(message.id);
        }
      }
    }
  }

  return NextResponse.json({ received: true }, { status: failed ? 500 : 200 });
}
