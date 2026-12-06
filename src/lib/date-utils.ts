export const DEFAULT_TIMEZONE = "Asia/Jakarta";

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

/**
 * Mengembalikan awal dan akhir bulan berjalan (YYYY-MM-DD) dalam zona waktu profil.
 */
export function getCurrentMonthRange(timeZone: string = DEFAULT_TIMEZONE): {
  startOfMonth: string;
  endOfMonth: string;
  today: string;
} {
  const today = getTodayKey(timeZone);
  const [yearStr, monthStr] = today.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);

  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startOfMonth = `${yearStr}-${monthStr}-01`;
  const endOfMonth = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, "0")}`;

  return { startOfMonth, endOfMonth, today };
}
