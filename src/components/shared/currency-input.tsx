"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface CurrencyInputProps
  extends Omit<
    React.ComponentProps<typeof Input>,
    "type" | "value" | "onChange"
  > {
  value: number | string | undefined | null;
  onValueChange: (value: number | "") => void;
}

function formatDigitsId(digits: string): string {
  if (!digits) return "";
  const num = Number(digits);
  if (!Number.isFinite(num)) return "";
  return new Intl.NumberFormat("id-ID").format(num);
}

export function CurrencyInput({
  value,
  onValueChange,
  className,
  placeholder = "0",
  ...props
}: CurrencyInputProps) {
  const digits =
    value === "" || value === undefined || value === null
      ? ""
      : String(value).replace(/\D/g, "");

  const displayValue = digits ? formatDigitsId(digits) : "";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/\D/g, "");
    if (!cleaned) {
      onValueChange("");
      return;
    }
    const parsed = Number(cleaned);
    onValueChange(Number.isFinite(parsed) ? parsed : "");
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