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
        "font-heading text-xl font-extrabold tracking-tight text-foreground",
        className,
      )}
    >
      {APP_NAME}
    </Link>
  );
}
