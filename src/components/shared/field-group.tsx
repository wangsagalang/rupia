import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FieldGroupProps {
  htmlFor: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function FieldGroup({
  htmlFor,
  label,
  hint,
  error,
  required = false,
  className,
  children,
}: FieldGroupProps) {
  const hintId = hint ? `${htmlFor}-hint` : undefined;
  const errorId = error ? `${htmlFor}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="block text-sm font-medium text-foreground"
        >
          {label}
          {required ? (
            <span className="ml-0.5 text-[var(--expense)]" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
        {hint ? (
          <span id={hintId} className="text-xs text-muted-foreground">
            {hint}
          </span>
        ) : null}
      </div>

      <div aria-describedby={describedBy}>{children}</div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium text-[var(--expense)]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
