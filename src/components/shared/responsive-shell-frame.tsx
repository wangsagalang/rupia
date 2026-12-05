import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ResponsiveShellFrameProps {
  children: ReactNode;
  topBar?: ReactNode;
  bottomBar?: ReactNode;
  className?: string;
  contentClassName?: string;
}

export function ResponsiveShellFrame({
  children,
  topBar,
  bottomBar,
  className,
  contentClassName,
}: ResponsiveShellFrameProps) {
  return (
    <div
      className={cn(
        "flex min-h-dvh w-full flex-col overflow-x-clip bg-background text-foreground",
        className,
      )}
    >
      {topBar ? (
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
          {topBar}
        </header>
      ) : null}

      <main
        className={cn(
          "mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 sm:px-6 lg:pb-8",
          contentClassName,
        )}
      >
        {children}
      </main>

      {bottomBar ? (
        <nav
          aria-label="Navigasi bawah"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden"
        >
          {bottomBar}
        </nav>
      ) : null}
    </div>
  );
}
