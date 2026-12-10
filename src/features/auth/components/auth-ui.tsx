import type { ComponentProps, ReactNode } from "react";
import type { FieldError } from "react-hook-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type AuthCardProps = {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function AuthCard({
  title,
  description,
  children,
  footer,
}: AuthCardProps) {
  return (
    <Card>
      <CardHeader>
        <h1 className="font-heading text-3xl font-semibold tracking-[-0.02em]">
          {title}
        </h1>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="space-y-6">{children}</CardContent>
      {footer ? (
        <CardFooter className="justify-center text-sm text-muted-foreground">
          {footer}
        </CardFooter>
      ) : null}
    </Card>
  );
}

export type Notice = { type: "error" | "success"; text: string };

export function FormNotice({ notice }: { notice: Notice | null }) {
  if (!notice) return null;
  const isError = notice.type === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "rounded-sm border px-3 py-2 text-sm",
        isError
          ? "border-expense/30 bg-expense-soft text-expense"
          : "border-income/30 bg-income-soft text-income",
      )}
    >
      {notice.text}
    </div>
  );
}

type AuthFieldProps = Omit<ComponentProps<typeof Input>, "id"> & {
  id: string;
  label: string;
  error?: FieldError;
  hint?: string;
};

export function AuthField({
  id,
  label,
  error,
  hint,
  ...inputProps
}: AuthFieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...inputProps}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-expense">
          {error.message}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const LINK_CLASS =
  "font-medium text-foreground underline underline-offset-4";
