import { cn } from "@/lib/utils";

interface StatusProgressProps {
  current: number;
  target: number;
  warningThreshold?: number;
  label?: string;
  showBadge?: boolean;
  mode?: "budget" | "goal";
  className?: string;
}

export function StatusProgress({
  current,
  target,
  warningThreshold = 0.8,
  label,
  showBadge = true,
  mode = "budget",
  className,
}: StatusProgressProps) {
  const safeTarget = target > 0 ? target : 1;
  const ratio = Math.max(0, current / safeTarget);
  const visualPercent = Math.min(100, Math.round(ratio * 100));
  const actualPercent = Math.round(ratio * 100);

  const state: "exceeded" | "warning" | "normal" =
    ratio >= 1 ? "exceeded" : ratio >= warningThreshold ? "warning" : "normal";

  const barColorClass =
    mode === "goal"
      ? "bg-primary"
      : state === "exceeded"
        ? "bg-[var(--expense)]"
        : state === "warning"
          ? "bg-[var(--warning)]"
          : "bg-[var(--income)]";

  const badgeClass =
    mode === "goal"
      ? "bg-primary/10 text-primary border-primary/20"
      : state === "exceeded"
        ? "bg-[var(--expense-soft)] text-[var(--expense)] border-[var(--expense)]/20"
        : state === "warning"
          ? "bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/25"
          : "bg-[var(--income-soft)] text-[var(--income)] border-[var(--income)]/20";

  const defaultStatusLabel =
    mode === "goal"
      ? state === "exceeded"
        ? "Tercapai"
        : state === "warning"
          ? "Hampir tercapai"
          : "Berjalan"
      : state === "exceeded"
        ? "Melebihi batas"
        : state === "warning"
          ? "Mendekati batas"
          : "Aman";

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">{label ?? "Progres"}</span>
          {showBadge ? (
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium tracking-[-0.01em]",
                badgeClass,
              )}
            >
              {defaultStatusLabel}
            </span>
          ) : null}
        </div>

        <span className="font-semibold text-foreground tabular-nums-finance">
          {actualPercent}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={Math.min(100, actualPercent)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn("h-full transition-all duration-200", barColorClass)}
          style={{ width: `${visualPercent}%` }}
        />
      </div>
    </div>
  );
}
