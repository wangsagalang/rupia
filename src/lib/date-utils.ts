export const DEFAULT_TIMEZONE = "Asia/Jakarta";

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
    return true;
  } catch {
    return false;
  }
}

/** Validasi tanggal kalender nyata (menolak 2026-02-31 dan sejenisnya). */
export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Mengubah Date atau ISO string menjadi YYYY-MM-DD sesuai zona waktu profil pengguna.
 * Mencegah bug pergantian hari UTC pada pukul 00:00 - 07:00 WIB.
 */
export function toProfileDateKey(
  value: Date | string | number = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return toProfileDateKey(new Date(), timeZone);
  }

  // Locale 'en-CA' menghasilkan format ISO YYYY-MM-DD secara native
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: DEFAULT_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  }
}

/**
 * Mengembalikan tanggal hari ini (YYYY-MM-DD) dalam zona waktu profil.
 */
export function getTodayKey(timeZone: string = DEFAULT_TIMEZONE): string {
  return toProfileDateKey(new Date(), timeZone);
}

/** Benar bila tanggal belum terjadi di zona waktu profil. */
export function isFutureDateKey(
  dateKey: string,
  timeZone: string = DEFAULT_TIMEZONE,
  now: Date = new Date(),
): boolean {
  return dateKey > toProfileDateKey(now, timeZone);
}

/** Kunci tanggal N hari lalu; berguna untuk membatasi query riwayat. */
export function daysAgoKey(
  days: number,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  // Geser berbasis epoch, bukan tanggal lokal server, agar hasil sama di
  // server UTC maupun zona lain.
  return toProfileDateKey(Date.now() - days * 86_400_000, timeZone);
}
