import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description?: string;
  id?: string;
  className?: string;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  id,
  className,
}: SectionHeadingProps) {
  return (
    <div className={cn("max-w-2xl space-y-3", className)}>
      <p className="flex items-center gap-2 eyebrow text-muted-foreground">
        <span aria-hidden className="h-px w-8 bg-foreground/40" />
        {eyebrow}
      </p>
      <h2
        id={id}
        className="font-heading text-3xl font-semibold tracking-[-0.02em] text-balance sm:text-4xl"
      >
        {title}
      </h2>
      {description ? (
        <p className="max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
          {description}
        </p>
      ) : null}
    </div>
  );
}
