import Link from "next/link";
import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

type WordmarkProps = {
  href?: string;
  className?: string;
};

export function Wordmark({ href = "/overview", className }: WordmarkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-baseline gap-1 font-heading text-xl font-semibold tracking-[-0.02em] text-foreground",
        className,
      )}
    >
      {APP_NAME}
      <span
        aria-hidden
        className="mb-0.5 size-1.5 rounded-full bg-[var(--soft-orange)]"
      />
    </Link>
  );
}
