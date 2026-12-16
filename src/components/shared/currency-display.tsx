import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AmountTone } from "@/types";

const TONE_CLASS: Record<AmountTone, string> = {
  income: "text-income",
  expense: "text-expense",
  neutral: "text-foreground",
};

const SIZE_CLASS = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-2xl",
  xl: "text-4xl",
} as const;

type CurrencyDisplayProps = {
  amount: number;
  tone?: AmountTone | "auto";
  size?: keyof typeof SIZE_CLASS;
  signed?: boolean;
  compact?: boolean;
  currency?: string;
  className?: string;
};

export function CurrencyDisplay({
  amount,
  tone = "neutral",
  size = "md",
  signed = false,
  compact = false,
  currency,
  className,
}: CurrencyDisplayProps) {
  const resolved: AmountTone =
    tone === "auto"
      ? amount > 0
        ? "income"
        : amount < 0
          ? "expense"
          : "neutral"
      : tone;

  return (
    <span
      className={cn(
        "amount max-w-full [overflow-wrap:anywhere]",
        TONE_CLASS[resolved],
        SIZE_CLASS[size],
        className,
      )}
    >
      {formatCurrency(amount, { currency, compact, signed })}
    </span>
  );
}
