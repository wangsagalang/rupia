#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";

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

const env = readEnvFile(".env.local");
const raw =
  process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER ??
  env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER ??
  "";
const digits = raw.replace(/\D/g, "");

if (!digits) {
  console.error(
    "NEXT_PUBLIC_WHATSAPP_BOT_NUMBER belum diisi di .env.local.\n" +
      "Contoh: NEXT_PUBLIC_WHATSAPP_BOT_NUMBER=6281234567890",
  );
  process.exit(1);
}

const url = `https://wa.me/${digits}`;
const terminalQr = await QRCode.toString(url, {
  type: "terminal",
  small: true,
  errorCorrectionLevel: "M",
});

console.log(`\nQR WhatsApp Rupia\n${url}\n`);
console.log(terminalQr);

if (process.argv.includes("--save")) {
  const output = path.join(process.cwd(), "public", "whatsapp-bot-qr.png");
  fs.mkdirSync(path.dirname(output), { recursive: true });
  await QRCode.toFile(output, url, {
    width: 600,
    margin: 2,
    color: { dark: "#0f2218ff", light: "#ffffffff" },
  });
  console.log(`\nPNG disimpan: ${output}`);
}
