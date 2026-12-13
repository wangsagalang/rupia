#!/usr/bin/env node
import fs from "node:fs";

function readEnvFile(file) {
  if (!fs.existsSync(file)) return {};
  const env = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[match[1]] = value;
  }
  return env;
}

const fileEnv = { ...readEnvFile(".env"), ...readEnvFile(".env.local") };
const read = (key) => (process.env[key] ?? fileEnv[key] ?? "").trim();

const required = [
  "WHATSAPP_VERIFY_TOKEN",
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
  "WHATSAPP_APP_SECRET",
  "NEXT_PUBLIC_WHATSAPP_BOT_NUMBER",
];

const missing = required.filter((key) => !read(key));
const apiVersion = read("WHATSAPP_API_VERSION") || "v22.0";
const publicNumber = read("NEXT_PUBLIC_WHATSAPP_BOT_NUMBER").replace(/\D/g, "");
const appUrl = read("NEXT_PUBLIC_APP_URL").replace(/\/+$/, "");

console.log("Cek konfigurasi bot WhatsApp Rupia\n");

for (const key of required) {
  const value = read(key);
  console.log(`${value ? "OK  " : "MISS"}  ${key}`);
}

if (missing.length > 0) {
  console.error(
    `\n${missing.length} variabel belum diisi. Salin contoh dari .env.example, ` +
      "lalu isi nilainya dari dashboard Meta.\nPanduan: docs/whatsapp-bot.md",
  );
  process.exit(1);
}

const phoneNumberId = read("WHATSAPP_PHONE_NUMBER_ID");
const accessToken = read("WHATSAPP_ACCESS_TOKEN");

console.log(`\nNomor publik : ${publicNumber}`);
console.log(`API version  : ${apiVersion}`);
console.log(
  appUrl
    ? `Webhook URL  : ${appUrl}/api/whatsapp/webhook`
    : "Webhook URL  : NEXT_PUBLIC_APP_URL belum diisi",
);

const response = await fetch(
  `https://graph.facebook.com/${apiVersion}/${phoneNumberId}?fields=display_phone_number,verified_name,quality_rating,code_verification_status`,
  { headers: { Authorization: `Bearer ${accessToken}` } },
);
const body = await response.json();

if (!response.ok) {
  console.error(
    `\nGagal memanggil Graph API (${response.status}): ${
      body?.error?.message ?? "tanpa pesan error"
    }`,
  );
  console.error(
    "Periksa WHATSAPP_PHONE_NUMBER_ID dan WHATSAPP_ACCESS_TOKEN di dashboard Meta.",
  );
  process.exit(1);
}

const metaDigits = String(body.display_phone_number ?? "").replace(/\D/g, "");
console.log(`\nNomor di Meta: ${body.display_phone_number}`);
console.log(`Nama bisnis  : ${body.verified_name ?? "-"}`);
console.log(`Kualitas     : ${body.quality_rating ?? "-"}`);

if (metaDigits && metaDigits !== publicNumber) {
  console.error(
    "\nNomor publik di .env.local tidak sama dengan nomor di Meta.\n" +
      `QR/link menuju ${publicNumber}, sedangkan bot memakai ${metaDigits}. ` +
      "Samakan NEXT_PUBLIC_WHATSAPP_BOT_NUMBER dengan nomor Cloud API.",
  );
  process.exit(1);
}

console.log("\nSemua konfigurasi WhatsApp terlihat beres.");
console.log(
  "Pastikan webhook Meta sudah subscribe ke field `messages` dan App Secret cocok.",
);
