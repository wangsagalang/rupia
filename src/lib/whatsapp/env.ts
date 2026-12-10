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
