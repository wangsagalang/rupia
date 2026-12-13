# RUPIA

Aplikasi keuangan pribadi multi-user berbasis Progressive Web App.
Default: mata uang IDR, zona waktu Asia/Jakarta.

Desain memakai arah **"Buku Kas"**: kertas hangat, tinta hijau, garis tipis,
angka tabular, dan tanpa gradien/glow/glassmorphism. Aturan lengkap ada di
[`design-system/rupia/MASTER.md`](design-system/rupia/MASTER.md).

## Stack

Next.js (App Router) · TypeScript (strict) · Tailwind CSS · shadcn/ui ·
Lucide React · React Hook Form · Zod · Recharts · Supabase

## Memulai

```bash
npm install
cp .env.example .env.local   # isi nilai yang diperlukan
npm run dev
```

## Skill desain (opsional)

```bash
npm install -g ui-ux-pro-max-cli
uipro init --ai opencode
```

## Bot WhatsApp

Bot memakai WhatsApp Cloud API resmi Meta. Panduan setup lengkap ada di
[`docs/whatsapp-bot.md`](docs/whatsapp-bot.md).

Setelah env WhatsApp dan `SUPABASE_SECRET_KEY` diisi, hubungkan nomor lewat
**Pengaturan → WhatsApp**, lalu kirim pesan seperti:

```text
makan siang 25rb
gaji 2jt
/saldo
/laporan
```

QR bot bisa dibuat dari terminal:

```bash
npm run wa:qr        # tampil di terminal
npm run wa:qr:save   # simpan ke public/whatsapp-bot-qr.png
npm run wa:check     # validasi env & nomor bot ke Graph API
```

QR di atas hanya membuka chat bot, bukan QR pairing perangkat. Scan dengan kamera
HP, jangan lewat menu **Perangkat tertaut** WhatsApp.
