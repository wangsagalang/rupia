import {
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
  DEFAULT_TIMEZONE,
} from "@/lib/constants";

type CurrencyOptions = {
  currency?: string;
  compact?: boolean;
  signed?: boolean;
};

const currencyFormatters = new Map<string, Intl.NumberFormat>();

function getCurrencyFormatter(
  currency: string,
  compact: boolean,
): Intl.NumberFormat {
  const key = `${currency}:${compact ? "compact" : "full"}`;
  const cached = currencyFormatters.get(key);
  if (cached) return cached;

  const digits = currency === "IDR" ? 0 : 2;
  const formatter = new Intl.NumberFormat(
    DEFAULT_LOCALE,
    compact
      ? {
          style: "currency",
          currency,
          notation: "compact",
          minimumFractionDigits: 0,
          maximumFractionDigits: 1,
        }
      : {
          style: "currency",
          currency,
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        },
  );
  currencyFormatters.set(key, formatter);
  return formatter;
}

export function formatCurrency(
  amount: number,
  options: CurrencyOptions = {},
): string {
  const {
    currency = DEFAULT_CURRENCY,
    compact = false,
    signed = false,
  } = options;
  if (!Number.isFinite(amount)) return "—";

  const formatter = getCurrencyFormatter(currency, compact);
  if (!signed) return formatter.format(amount);

  const sign = amount > 0 ? "+" : amount < 0 ? "−" : "";
  return `${sign}${formatter.format(Math.abs(amount))}`;
}

type DateInput = Date | string | number;

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

function toDate(value: DateInput): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function displayZone(value: DateInput, timeZone: string): string {
  return typeof value === "string" && DATE_ONLY_RE.test(value)
    ? "UTC"
    : timeZone;
}

function formatInZone(
  value: DateInput,
  options: Intl.DateTimeFormatOptions,
  timeZone: string,
): string {
  const date = toDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    timeZone,
    ...options,
  }).format(date);
}

export function formatDate(
  value: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return formatInZone(
    value,
    { day: "numeric", month: "long", year: "numeric" },
    displayZone(value, timeZone),
  );
}

export function formatShortDate(
  value: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return formatInZone(
    value,
    { day: "numeric", month: "short" },
    displayZone(value, timeZone),
  );
}

export function formatMonthYear(
  value: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return formatInZone(
    value,
    { month: "long", year: "numeric" },
    displayZone(value, timeZone),
  );
}

export function toDateKey(
  value: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string | null {
  if (typeof value === "string" && DATE_ONLY_RE.test(value)) return value;
  const date = toDate(value);
  if (!date) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Kunci tanggal hari ini (YYYY-MM-DD) pada zona waktu tertentu. */
export function todayDateKey(timeZone: string = DEFAULT_TIMEZONE): string {
  return (
    toDateKey(new Date(), timeZone) ?? new Date().toISOString().slice(0, 10)
  );
}

/** Nama rekening atau kategori, ditandai bila sudah diarsipkan. */
export function formatArchivable(item: {
  name: string;
  is_archived: boolean;
}): string {
  return item.is_archived ? `${item.name} (diarsipkan)` : item.name;
}
