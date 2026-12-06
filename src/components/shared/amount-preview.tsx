import { formatCurrency } from "@/lib/format";

type AmountPreviewProps = {
  value: unknown;
  currency: string;
};

export function AmountPreview({ value, currency }: AmountPreviewProps) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  return (
    <p className="text-xs text-muted-foreground">
      {formatCurrency(amount, { currency })}
    </p>
  );
}
