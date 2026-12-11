"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { FieldGroup } from "@/components/shared/field-group";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface PasswordFieldGroupProps {
  id: string;
  name: string;
  label: string;
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  autoComplete?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
  className?: string;
}

export function PasswordFieldGroup({
  id,
  name,
  label,
  value,
  defaultValue,
  placeholder = "Masukkan kata sandi",
  hint,
  error,
  required = false,
  autoComplete = "current-password",
  disabled = false,
  onChange,
  className,
}: PasswordFieldGroupProps) {
  const [visible, setVisible] = useState(false);

  return (
    <FieldGroup
      htmlFor={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={className}
    >
      <div className="relative flex items-center">
        <Input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          defaultValue={defaultValue}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          className="min-h-11 pr-11"
        />
        <button
          type="button"
          disabled={disabled}
          aria-label={
            visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
          }
          aria-pressed={visible}
          onClick={() => setVisible((prev) => !prev)}
          className={cn(
            "absolute right-1.5 inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50",
          )}
        >
          {visible ? (
            <EyeOffIcon className="h-4 w-4" aria-hidden="true" />
          ) : (
            <EyeIcon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </FieldGroup>
  );
}
