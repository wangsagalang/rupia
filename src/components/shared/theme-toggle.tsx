"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

/** Tombol tema minimalis, kontras di kanvas gelap maupun terang. */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const isDark = !mounted || resolvedTheme === "dark";

  return (
    <button
      type="button"
      aria-label={isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      title={isDark ? "Mode terang" : "Mode gelap"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-full border border-border/60 bg-card/60 text-muted-foreground backdrop-blur-xl transition-[color,background-color,transform] duration-[var(--duration-press)] ease-[var(--ease-press)] hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95",
        className,
      )}
    >
      {isDark ? (
        <Sun className="size-4" strokeWidth={1.6} aria-hidden />
      ) : (
        <Moon className="size-4" strokeWidth={1.6} aria-hidden />
      )}
    </button>
  );
}
