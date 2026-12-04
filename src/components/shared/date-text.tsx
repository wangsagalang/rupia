import { cn } from "@/lib/utils";

interface DateTextProps {
  value: string | Date;
  variant?: "short" | "medium" | "long";
  className?: string;
}

const FORMAT_OPTIONS: Record<
  NonNullable<DateTextProps["variant"]>,
  Intl.DateTimeFormatOptions
> = {
  short: { day: "2-digit", month: "short", timeZone: "Asia/Jakarta" },
  medium: {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  },
  long: {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  },
};

export function DateText({
  value,
  variant = "medium",
  className,
}: DateTextProps) {
  const dateObj = typeof value === "string" ? new Date(value) : value;
  const isValid = dateObj instanceof Date && !Number.isNaN(dateObj.getTime());

  const label = isValid
    ? new Intl.DateTimeFormat("id-ID", FORMAT_OPTIONS[variant]).format(dateObj)
    : String(value);

  return (
    <time
      dateTime={isValid ? dateObj.toISOString() : undefined}
      className={cn("tabular-nums-finance text-muted-foreground", className)}
    >
      {label}
    </time>
  );
}
