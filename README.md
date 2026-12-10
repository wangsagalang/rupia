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
