# RUPIA — Design System "Buku Kas"

Arah visual: buku kas/ledger yang terasa dicatat tangan, bukan dashboard SaaS generik.
Tujuan eksplisit: **anti-AI look** — tanpa gradien neon, glow, glassmorphism, sudut
membulat besar, dan kartu serba sama.

## Prinsip

1. **Kertas, bukan kanvas.** Latar krem hangat, permukaan kartu lebih terang, garis tipis.
2. **Tinta, bukan neon.** Hijau tinta sebagai warna utama; terakota untuk peringatan/pengeluaran.
3. **Garis, bukan bayangan.** Hierarki dibangun dengan border, rule, dan spasi.
4. **Angka dulu.** Nominal memakai tabular numerals dan tidak boleh terpotong.
5. **Asimetri terkendali.** Grid 12 kolom, komposisi 5/3/4, bukan tiga kartu identik.
6. **Satu bahasa.** Semua copy bahasa Indonesia, tenang, tidak hiperbolik.
7. **Aksesibel.** Kontras teks >= 4.5:1, target sentuh >= 44px, fokus terlihat.

## Token warna (light)

| Token            | Nilai     | Catatan        |
| ---------------- | --------- | -------------- |
| background       | `#DCE9D4` | kertas hijau   |
| foreground       | `#12231B` | tinta hijau    |
| card             | `#F4FAF0` | kertas kartu   |
| primary          | `#1B6B4A` | hijau zamrud   |
| accent           | `#BFD7B2` | sage wash      |
| muted-foreground | `#46594C` | kontras ±5.9:1 |
| border           | `#B8CBAE` | garis kertas   |
| income           | `#2F6B4F` | masuk          |
| expense          | `#A6402F` | keluar         |
| warning          | `#8A5A1E` | peringatan     |

Dark mode default memakai `#0F2218` (hutan pinus) + `#E7EFE1` (kapur), bukan slate/emerald.

## Tipografi

- Heading: **Fraunces** (serif variabel), weight 500–600, tracking rapat.
- Body/UI: **Inter**, 14px dasar, line-height 1.6.
- Label: uppercase 10–11px, letter-spacing 0.14–0.18em.
- Angka: `font-variant-numeric: tabular-nums`, kelas `.amount`.

## Geometri

- Radius: 4px (`rounded-md`) untuk kartu, 2px (`rounded-sm`) untuk tag/tombol kecil.
- Tanpa `shadow-*`. Overlay boleh memakai scrim, bukan blur dekoratif.
- Pemisah: `border-b border-border`, `divide-y divide-border`.

## Komponen kunci

- **PageHeader**: eyebrow + judul serif 4xl/5xl + rule bawah.
- **StatBlock**: border atas 2px sesuai makna, label uppercase, nilai tabular tanpa truncate.
- **StatusBadge**: kotak kecil, uppercase, dot 4px, bukan pill.
- **Card**: border 1px, radius 4px, tanpa bayangan.
- **Chart**: SVG tanpa teks di dalam viewBox (agar tidak terdistorsi), label HTML,
  tooltip tanggal + nominal, dukung keyboard dan tabel sr-only.

## Anti-pattern yang dilarang

- Gradien (terutama ungu/biru/emerald), glow, `backdrop-blur` dekoratif.
- `rounded-2xl`/`rounded-3xl` untuk kartu, `rounded-full` untuk tombol/tag.
- Statistik yang terpotong (`truncate`) atau nominal tanpa tabular numerals.
- Tiga kartu KPI identik tanpa hierarki, ikon sparkles sebagai hiasan.
- Warna hardcoded per halaman; wajib token semantik.
- Label Inggris di tengah UI Indonesia.

## Checklist sebelum rilis

- [ ] Light & dark diperiksa terpisah, kontras >= 4.5:1.
- [ ] Nominal besar tidak terpotong di 320–375px.
- [ ] Grafik punya label tanggal, tooltip, fokus keyboard, dan alternatif tabel.
- [ ] Tidak ada gradien/glow/blur dekoratif.
- [ ] Target sentuh >= 44px di navigasi dan filter.
- [ ] `npm run typecheck`, `npm run lint`, `npm run build` lolos.
