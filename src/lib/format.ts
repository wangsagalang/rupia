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

function toDate(value: DateInput): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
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
    timeZone,
  );
}

export function formatShortDate(
  value: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return formatInZone(value, { day: "numeric", month: "short" }, timeZone);
}

export function formatDateTime(
  value: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return formatInZone(
    value,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    },
    timeZone,
  );
}

export function formatMonthYear(
  value: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return formatInZone(value, { month: "long", year: "numeric" }, timeZone);
}

export function toDateKey(
  value: DateInput,
  timeZone: string = DEFAULT_TIMEZONE,
): string | null {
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