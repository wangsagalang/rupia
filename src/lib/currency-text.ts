/** Angka Rupiah, "" bila kosong, atau NaN bila tulisannya tidak jelas. */
export type CurrencyValue = number | "";

const GROUPED = /^\d{1,3}(\.\d{3})+$/;

function groupDigits(digits: string): string {
  return digits.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+$)/g, ".");
}

function wholePart(text: string): string {
  return text.replace("-", "").split(",")[0];
}

/** Benar bila titik di `next` hanya sisa pemisah ribuan yang dipasang aplikasi. */
function onlyEditsDigits(previous: string, next: string): boolean {
  const old = wholePart(previous);
  if (old.includes(".") && !GROUPED.test(old)) return false;

  const shortest = Math.min(old.length, next.length);
  let prefix = 0;
  while (prefix < shortest && old[prefix] === next[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < shortest - prefix &&
    old[old.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const inserted = next.slice(prefix, next.length - suffix);
  if (inserted.includes(".")) return false;
  return inserted.length <= 1 || prefix + suffix === old.length;
}

/**
 * Membaca isi kolom nominal dengan format Indonesia: titik untuk ribuan, koma
 * untuk desimal. Tulisan yang bisa berarti dua nominal menghasilkan NaN supaya
 * ditolak validasi, bukan ditebak.
 *
 * `previous` adalah teks sebelum diubah, untuk membedakan titik yang diketik
 * pengguna dari titik yang dipasang aplikasi.
 */
export function readCurrencyText(
  raw: string,
  previous = "",
): { text: string; value: CurrencyValue } {
  const cleaned = raw.replace(/[\u2212\u2013]/g, "-").replace(/[^\d.,-]/g, "");
  // "0-" terjadi saat minus diketik setelah angka 0 bawaan.
  const signed = cleaned === "0-" ? "-" : cleaned;
  const sign = signed.startsWith("-") ? "-" : "";
  const body = signed.slice(sign.length);

  if (body === "") return { text: sign, value: sign ? Number.NaN : "" };
  if (body.includes("-")) return { text: signed, value: Number.NaN };

  const comma = body.indexOf(",");
  const whole = comma === -1 ? body : body.slice(0, comma);
  const tail = comma === -1 ? "" : body.slice(comma);

  // Titik di ujung berarti pengguna masih mengetik, misalnya "1." lalu "000".
  const settled = whole.replace(/\.$/, "");
  const isClear = /^\d+$/.test(settled) || GROUPED.test(settled);
  if (!isClear && !(whole && onlyEditsDigits(previous, whole))) {
    return { text: signed, value: Number.NaN };
  }

  const digits = whole.replace(/\./g, "");
  if (digits === "") return { text: signed, value: Number.NaN };

  const trailingDot = isClear && whole !== settled ? "." : "";
  const text = `${sign}${groupDigits(digits)}${trailingDot}${tail}`;
  // Tiga angka setelah koma bisa berarti ribuan gaya Inggris ("1,000").
  if (!/^(,\d{0,2})?$/.test(tail)) return { text, value: Number.NaN };

  const amount = Number(`${digits}.${tail.slice(1) || "0"}`);
  return { text, value: sign && amount !== 0 ? -amount : amount };
}

/** Menampilkan nominal tersimpan di kolom isian. */
export function formatCurrencyText(
  value: number | string | null | undefined,
): string {
  if (value === "" || value === null || value === undefined) return "";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(
    amount,
  );
}
