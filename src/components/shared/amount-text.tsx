import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

type AmountTone = "neutral" | "income" | "expense" | "warning" | "auto";

interface AmountTextProps {
  value: number;
  currency?: string;
  tone?: AmountTone;
  withSign?: boolean;
  className?: string;
}

const TONE_CLASS: Record<Exclude<AmountTone, "auto">, string> = {
  neutral: "text-foreground",
  income: "text-[var(--income)]",
  expense: "text-[var(--expense)]",
  warning: "text-[var(--warning)]",
};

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

  // Pengeluaran selalu ditulis sebagai nilai negatif saat tanda ditampilkan.
  const displayValue =
    withSign && resolvedTone === "expense" ? -Math.abs(value) : value;

  return (
    <span
      className={cn(
        "amount inline-block max-w-full [overflow-wrap:anywhere] tabular-nums-finance",
        TONE_CLASS[resolvedTone],
        className,
      )}
    >
      {formatCurrency(displayValue, { currency, signed: withSign })}
    </span>
  );
}
