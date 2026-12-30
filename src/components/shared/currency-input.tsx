"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import {
  formatCurrencyText,
  readCurrencyText,
  type CurrencyValue,
} from "@/lib/currency-text";
import { cn } from "@/lib/utils";

interface CurrencyInputProps extends Omit<
  React.ComponentProps<typeof Input>,
  "type" | "value" | "onChange"
> {
  value: number | string | undefined | null;
  /** Menerima NaN bila tulisannya tidak jelas, supaya ditolak validasi. */
  onValueChange: (value: CurrencyValue) => void;
}

export function CurrencyInput({
  value,
  onValueChange,
  className,
  placeholder = "0",
  ...props
}: CurrencyInputProps) {
  const [typed, setTyped] = React.useState<{
    text: string;
    value: CurrencyValue;
  }>({ text: "", value: "" });

  // Pertahankan tulisan pengguna selama nilainya masih sama dengan isi form;
  // bila form diisi ulang dari luar, tampilkan nilai barunya.
  const displayValue = Object.is(typed.value, value ?? "")
    ? typed.text
    : formatCurrencyText(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = readCurrencyText(e.target.value, displayValue);
    setTyped(next);
    onValueChange(next.value);
  };

  return (
    <Input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder={placeholder}
      value={displayValue}
      onChange={handleChange}
      className={cn("tabular-nums", className)}
      {...props}
    />
  );
}
