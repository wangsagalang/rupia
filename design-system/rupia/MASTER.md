# RUPIA — Referensi Visual "Monex Dark Fintech"

Arah visual RUPIA mengacu pada tampilan **Monex**: kanvas obsidian gelap, permukaan slate, aksen lime-volt, kartu membulat, dan angka tabular. Monex dipakai sebagai **referensi visual saja**; fitur, alur, data IDR, dan Bahasa Indonesia tetap milik RUPIA.

## Prinsip

1. **Kanvas gelap, bukan hiasan.** Latar `#080A0E` dengan grid titik halus; kartu `#12151C`, permukaan naik `#1B1F2A`.
2. **Lime sebagai aksen utama.** `#C5F82A` untuk CTA, fokus, dan nilai positif; teks di atas lime selalu gelap `#080A0E`.
3. **Tipografi Inter.** Heading dan isi memakai Inter; nominal memakai `.amount` dengan `tabular-nums`.
4. **Kartu membulat.** Radius kartu 24–32px, tombol dan badge berbentuk pill, garis 1px `rgba(255,255,255,0.08)`.
5. **Satu bahasa.** Semua copy tetap Bahasa Indonesia, tenang, tidak hiperbolik. Jangan menyalin konten contoh seperti kartu Visa, kripto, atau saldo USD dari referensi.
6. **Aksesibel.** Kontras teks minimal 4.5:1, target sentuh minimal 44px, fokus terlihat, dan status tidak hanya dibedakan lewat warna.
7. **Tidak mengubah fitur.** Restyle hanya menyentuh token warna, tipografi, permukaan, dan kelas visual.

## Token warna mode gelap (default)

| Token            | Nilai     | Catatan              |
| ---------------- | --------- | -------------------- |
| background       | `#080A0E` | kanvas obsidian      |
| card             | `#12151C` | permukaan kartu      |
| popover/secondary| `#1B1F2A` | permukaan naik       |
| foreground       | `#F8FAFC` | teks utama           |
| muted-foreground | `#94A3B8` | teks sekunder        |
| primary          | `#C5F82A` | lime-volt            |
| primary-foreground | `#080A0E` | teks di atas lime   |
| border           | `#262C3C` | garis halus          |
| income           | `#C5F82A` | pemasukan            |
| expense          | `#FB7185` | pengeluaran          |
| warning          | `#FBBF24` | peringatan           |

Mode terang memakai permukaan slate bersih dengan aksen olive-lime (`#3F6212`) agar kontras teks dan tombol tetap terbaca.

## Tipografi

- Heading dan body: **Inter** (variable font).
- Angka: `.amount`, `font-variant-numeric: tabular-nums`, tebal 700.
- Eyebrow: uppercase 11px, tracking 0.16em, warna `primary`.

## Anti-pattern

- Menyalin layar atau fitur fiktif dari showcase Monex (kartu Visa, crypto portfolio, saldo USD).
- Memakai lime sebagai teks di atas latar terang tanpa penyesuaian kontras.
- Menghilangkan status/teks sehingga informasi hanya bergantung pada warna.
- Mengubah logika, data, atau alur fitur demi tampilan.
