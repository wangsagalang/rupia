import "server-only";

import { getWhatsAppConfig, hasWhatsAppWebhookConfig } from "./env";

const MAX_TEXT_LENGTH = 4000;
const RETRY_DELAY_MS = 300;

function chunkText(text: string): string[] {
  if (text.length <= MAX_TEXT_LENGTH) return [text];

  const chunks: string[] = [];
  let rest = text;
  while (rest.length > MAX_TEXT_LENGTH) {
    const slice = rest.slice(0, MAX_TEXT_LENGTH);
    const breakAt = Math.max(slice.lastIndexOf("\n"), slice.lastIndexOf(" "));
    const end = breakAt > 200 ? breakAt : MAX_TEXT_LENGTH;
    chunks.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

async function sendChunk(to: string, text: string): Promise<boolean> {
  const config = getWhatsAppConfig();
  const url = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "text",
          text: { preview_url: false, body: text },
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (response.ok) return true;

      const detail = await response.text();
      console.error(
        "[whatsapp] gagal mengirim pesan:",
        response.status,
        detail.slice(0, 300),
      );
    } catch (error) {
      console.error(
        "[whatsapp] error saat mengirim pesan:",
        error instanceof Error ? error.message : "unknown",
      );
    }

    if (attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }

  return false;
}

/** Kirim teks lewat WhatsApp Cloud API, dengan satu retry. */
export async function sendWhatsAppText(
  to: string,
  text: string,
): Promise<boolean> {
  const config = getWhatsAppConfig();
  if (!hasWhatsAppWebhookConfig(config)) {
    console.error("[whatsapp] konfigurasi Cloud API belum lengkap.");
    return false;
  }

  const chunks = chunkText(text);
  for (const chunk of chunks) {
    if (!(await sendChunk(to, chunk))) return false;
  }

  return true;
}
