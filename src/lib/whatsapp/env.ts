import "server-only";

export type WhatsAppConfig = {
  verifyToken: string;
  accessToken: string;
  phoneNumberId: string;
  appSecret: string;
  apiVersion: string;
};

export function getWhatsAppConfig(): WhatsAppConfig {
  return {
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN?.trim() ?? "",
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN?.trim() ?? "",
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? "",
    appSecret: process.env.WHATSAPP_APP_SECRET?.trim() ?? "",
    apiVersion: process.env.WHATSAPP_API_VERSION?.trim() || "v22.0",
  };
}

export function hasWhatsAppWebhookConfig(config: WhatsAppConfig): boolean {
  return Boolean(
    config.verifyToken &&
    config.accessToken &&
    config.phoneNumberId &&
    config.appSecret,
  );
}

export const WHATSAPP_ENV_KEYS = [
  "WHATSAPP_VERIFY_TOKEN",
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
  "WHATSAPP_APP_SECRET",
  "NEXT_PUBLIC_WHATSAPP_BOT_NUMBER",
] as const;

/** Daftar env WhatsApp yang belum diisi, untuk ditampilkan di Pengaturan. */
export function getMissingWhatsAppEnvKeys(): string[] {
  const config = getWhatsAppConfig();
  const filled: Record<(typeof WHATSAPP_ENV_KEYS)[number], string> = {
    WHATSAPP_VERIFY_TOKEN: config.verifyToken,
    WHATSAPP_ACCESS_TOKEN: config.accessToken,
    WHATSAPP_PHONE_NUMBER_ID: config.phoneNumberId,
    WHATSAPP_APP_SECRET: config.appSecret,
    NEXT_PUBLIC_WHATSAPP_BOT_NUMBER:
      process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER?.trim() ?? "",
  };

  return WHATSAPP_ENV_KEYS.filter((key) => !filled[key]);
}
