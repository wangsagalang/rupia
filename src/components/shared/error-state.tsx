import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ErrorStateProps = {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
};

export function ErrorState({
  title = "Terjadi kesalahan",
  description = "Data belum bisa dimuat. Coba lagi sebentar.",
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-md border border-expense/30 bg-expense-soft px-6 py-12 text-center",
        className,
      )}
    >
      <TriangleAlert className="size-6 text-expense" aria-hidden />
      <div className="space-y-1">
        <h2 className="font-heading text-base font-semibold text-expense">
          {title}
        </h2>
        <p className="max-w-sm text-sm text-foreground/80">{description}</p>
      </div>
      {onRetry ? (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Coba lagi
        </Button>
      ) : null}
    </div>
  );
}
