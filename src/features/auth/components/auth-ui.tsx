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
    <Card className="border-border/60 bg-card/80 shadow-[var(--shadow-float)] backdrop-blur-2xl">
      <CardHeader>
        <h1 className="font-heading text-[2rem] leading-tight font-semibold tracking-[-0.045em]">
          {title}
        </h1>
        {description ? (
          <CardDescription className="text-[13px] leading-relaxed">
            {description}
          </CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-5">{children}</CardContent>
      {footer ? (
        <CardFooter className="justify-center pt-1 text-[13px] text-muted-foreground">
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
        "rounded-2xl border px-3.5 py-3 text-[13px] leading-relaxed",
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
  "font-semibold text-primary underline-offset-4 transition-colors hover:underline";
