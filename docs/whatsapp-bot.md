# Bot WhatsApp Rupia

Bot ini memakai **WhatsApp Cloud API** resmi Meta, jadi webhook-nya bisa jalan
di Vercel tanpa server 24/7 atau scan QR.

## Kemampuan

- Catat pemasukan/pengeluaran dari chat biasa.
- Deteksi nominal: `25rb`, `2jt`, `1,5jt`, `Rp 250.000`.
- Deteksi jenis: `gaji`, `bonus`, `makan`, `bensin`, `bayar`, dll.
- Deteksi rekening dari nama rekening di pesan, misalnya `makan 25rb BCA`.
- Deteksi kategori dari kata kunci (`kopi` → Makanan & Minuman).
- Perintah: `/saldo`, `/laporan`, `/akun`, `/link`, `/unlink`, `/help`.
- Tautan nomor lewat kode sekali pakai dari halaman Pengaturan.

## 1. Siapkan Meta / WhatsApp Cloud API

1. Buat aplikasi di [Meta for Developers](https://developers.facebook.com/).
2. Tambahkan produk **WhatsApp**.
3. Di **WhatsApp → API Setup**, catat:
   - **Phone number ID**
   - **Temporary access token** (untuk tes)
4. Untuk produksi, buat **System User** dan token permanen dengan izin
   `whatsapp_business_messaging`. Simpan token sebagai env Vercel.
5. Di **App Settings → Basic**, catat **App Secret**.
6. Di mode tes, tambahkan nomor WhatsApp pribadimu ke daftar penerima.

## 2. Isi environment

Tambahkan ke `.env.local` (lokal) dan **Vercel → Project → Settings → Environment
Variables** (production):

```bash
SUPABASE_SECRET_KEY=...          # service role/secret key Supabase
WHATSAPP_VERIFY_TOKEN=...        # bebas, samakan dengan webhook Meta
WHATSAPP_ACCESS_TOKEN=...        # token permanen Meta
WHATSAPP_PHONE_NUMBER_ID=...     # Phone number ID
WHATSAPP_APP_SECRET=...          # App Secret Meta
WHATSAPP_API_VERSION=v22.0
NEXT_PUBLIC_WHATSAPP_BOT_NUMBER=628xxxxxxxxxx
```

`SUPABASE_SECRET_KEY` hanya boleh ada di server. Jangan pernah memberi awalan
`NEXT_PUBLIC_`.

## 3. Daftarkan webhook

Di **WhatsApp → Configuration → Webhook**:

- Callback URL: `https://<domain-kamu>/api/whatsapp/webhook`
- Verify token: samakan dengan `WHATSAPP_VERIFY_TOKEN`
- Subscribe ke field **messages**

Meta akan memanggil `GET /api/whatsapp/webhook` untuk verifikasi, lalu mengirim
pesan lewat `POST` dengan signature `X-Hub-Signature-256`. Route menolak request
yang signature-nya tidak cocok.

## 4. Hubungkan nomor

1. Buka **Rupia → Pengaturan → WhatsApp**.
2. Klik **Buat kode tautan**.
3. Kirim `/link KODE` dari WhatsApp ke nomor bot, atau scan QR yang muncul
   (QR langsung membawa perintah `/link KODE`).
4. Setelah terhubung, coba `makan siang 25rb` atau `/saldo`.

QR di halaman Pengaturan adalah QR untuk **membuka chat bot**, bukan QR login.
Cloud API resmi tidak memakai scan QR untuk pairing. Scan dengan kamera HP atau
kamera WhatsApp; kalau di-scan dari menu **Perangkat tertaut**, WhatsApp akan
menolak dengan pesan "QR tidak valid" karena QR itu bukan payload pairing.

Kode berlaku 15 menit dan hanya bisa dipakai sekali. Satu nomor hanya bisa
terhubung ke satu akun.

## Pemecahan masalah

Jalankan pemeriksaan konfigurasi:

```bash
npm run wa:check
```

Script ini memastikan semua env terisi, memanggil Graph API untuk membaca
`display_phone_number`, dan membandingkannya dengan
`NEXT_PUBLIC_WHATSAPP_BOT_NUMBER`.

| Gejala                          | Penyebab                                                                                            |
| ------------------------------- | --------------------------------------------------------------------------------------------------- |
| Scan QR → "QR tidak valid"      | Di-scan dari menu Perangkat tertaut. Scan pakai kamera HP; QR ini hanya membuka chat.               |
| Chat terbuka, bot diam          | Webhook menolak (503) karena env Meta kosong, atau webhook belum terdaftar di dashboard Meta.       |
| Webhook gagal diverifikasi Meta | `WHATSAPP_VERIFY_TOKEN` beda dengan yang diisi di dashboard, atau domain belum bisa diakses publik. |
| Balasan 401/403 dari Graph API  | `WHATSAPP_ACCESS_TOKEN` kedaluwarsa atau `WHATSAPP_PHONE_NUMBER_ID` salah.                          |
| Nomor bot tidak dikenal         | `NEXT_PUBLIC_WHATSAPP_BOT_NUMBER` bukan nomor Cloud API; samakan dengan nomor di dashboard Meta.    |

Webhook Meta tidak bisa menjangkau `localhost`. Untuk tes lokal, pakai tunnel
(misalnya `ngrok http 3000`) dan daftarkan URL publiknya, atau uji langsung di
deployment Vercel.

## Contoh chat

```text
makan siang 25rb
gaji 2jt
/keluar 50rb bensin
/masuk 500rb freelance
bayar listrik 250rb BCA
/saldo
/laporan
/akun
```

Balasan transaksi menyertakan kategori, rekening, dan saldo terbaru.

## Batasan saat ini

- Hanya pesan teks; gambar/struk belum diproses.
- Transfer antar rekening belum didukung lewat bot.
- Rekening dipilih dari nama yang disebut. Kalau hanya ada satu rekening
  aktif, bot memakainya; kalau lebih dari satu, sebutkan namanya.
- Kategori dipilih dari kata kunci; kalau tidak cocok, jatuh ke `Lainnya`.
- Bot memakai service role, jadi webhook wajib memverifikasi signature dan
  tidak boleh membocorkan `SUPABASE_SECRET_KEY`.

## Cek konfigurasi

```bash
npm run wa:check
```

Script ini mengecek env wajib, memanggil Graph API, dan membandingkan nomor
publik dengan nomor Cloud API.

## Keamanan

- Kode tautan disimpan sebagai hash SHA-256 dan kedaluwarsa 15 menit.
- Semua pesan masuk dicatat dengan `wa_message_id` unik untuk mencegah duplikat
  saat Meta mengirim ulang.
- Ada batas 20 pesan masuk per nomor per menit.
- Nomor yang belum terhubung hanya mendapat instruksi tautan.
