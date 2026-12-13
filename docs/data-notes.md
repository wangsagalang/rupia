# Catatan Data

## Migrasi `20261212010000_runtime_integrity_fixes.sql`

Migrasi ini mengunci mata uang ke IDR:

- `profiles.currency` dan `accounts.currency` yang bukan IDR diubah menjadi
  `IDR` **tanpa konversi nominal**.
- Constraint baru menolak mata uang selain IDR.

Artinya, kalau sebelum migrasi ada akun dengan saldo USD/EUR, nominalnya
sekarang terbaca sebagai IDR. Periksa backup Supabase jika pernah memakai
mata uang selain IDR, lalu restore atau koreksi nominalnya secara manual.

Aplikasi sekarang hanya menawarkan IDR di onboarding dan pengaturan.
