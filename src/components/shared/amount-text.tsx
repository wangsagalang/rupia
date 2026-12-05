import { cn } from "@/lib/utils";

type AmountTone = "neutral" | "income" | "expense" | "warning" | "auto";

interface AmountTextProps {
  value: number;
  currency?: string;
  tone?: AmountTone;
  withSign?: boolean;
  className?: string;
}

export function formatRupiahValue(value: number, currency = "IDR"): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  try {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(safeValue);
  } catch {
    return `Rp ${Math.round(safeValue).toLocaleString("id-ID")}`;
  }
}

export function AmountText({
  value,
  currency = "IDR",
  tone = "neutral",
  withSign = false,
  className,
}: AmountTextProps) {
  const resolvedTone: Exclude<AmountTone, "auto"> =
    tone === "auto"
      ? value > 0
        ? "income"
        : value < 0
          ? "expense"
          : "neutral"
      : tone;

  const toneClass =
    resolvedTone === "income"
      ? "text-[var(--income)]"
      : resolvedTone === "expense"
        ? "text-[var(--expense)]"
        : resolvedTone === "warning"
          ? "text-[var(--warning)]"
          : "text-foreground";

  const formatted = formatRupiahValue(Math.abs(value), currency);
  const signPrefix = withSign
    ? value > 0
      ? "+"
      : value < 0
        ? "-"
        : ""
    : value < 0 && tone === "neutral"
      ? "-"
      : "";

  return (
    <span
      className={cn(
        "tabular-nums-finance inline-block font-medium",
        toneClass,
        className,
      )}
    >
      {signPrefix}
      {formatted}
    </span>
  );
}
