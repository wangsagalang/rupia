import { cn } from "@/lib/utils";

interface DateTextProps {
  value: string | Date;
  variant?: "short" | "medium" | "long";
  timeZone?: string;
  className?: string;
}

const FORMAT_OPTIONS: Record<
  NonNullable<DateTextProps["variant"]>,
  Intl.DateTimeFormatOptions
> = {
  short: { day: "2-digit", month: "short" },
  medium: {
    day: "2-digit",
    month: "short",
    year: "numeric",
  },
  long: {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  },
};

export function DateText({
  value,
  variant = "medium",
  timeZone = "Asia/Jakarta",
  className,
}: DateTextProps) {
  const dateObj = typeof value === "string" ? new Date(value) : value;
  const isValid = dateObj instanceof Date && !Number.isNaN(dateObj.getTime());

  const label = isValid
    ? new Intl.DateTimeFormat("id-ID", {
        ...FORMAT_OPTIONS[variant],
        timeZone,
      }).format(dateObj)
    : String(value);

  return (
    <time
      dateTime={isValid ? dateObj.toISOString() : undefined}
      className={cn("text-muted-foreground tabular-nums-finance", className)}
    >
      {label}
    </time>
  );
}
