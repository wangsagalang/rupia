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
        "inline-flex items-baseline gap-1 font-brand text-xl font-extrabold tracking-[-0.04em] text-foreground",
        className,
      )}
    >
      {APP_NAME}
      <span
        aria-hidden
        className="mb-0.5 size-1.5 rounded-full bg-primary"
      />
    </Link>
  );
}
